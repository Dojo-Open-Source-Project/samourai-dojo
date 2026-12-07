/*!
 * pushtx/pushtx-rest-api.js
 * Copyright © 2019 – Katana Cryptographic Ltd. All Rights Reserved.
 */

import keysFile from "../keys/index.js";
import * as bitcoin from "../lib/bitcoin/engine.js";
import network from "../lib/bitcoin/network.js";
import {
	createRpcClient,
	type DojoRpcClient,
} from "../lib/bitcoind-rpc/rpc-client.js";
import db from "../lib/db/mysql-db-wrapper.js";
import errors from "../lib/errors.js";
import Logger from "../lib/logger.js";
import pushTxProcessor from "./pushtx-processor.js";

const keys = keysFile[
	network.key as keyof typeof keysFile
] as unknown as DojoConfig;

export interface ScheduledTxScriptEntry {
	tx: string;
	hop: number;
	nlocktime: number;
	strict_mode_vouts?: number[];
	delta?: number;
}

interface StrictModeFault {
	txid: string;
	hop: number;
	vouts: number;
}

/**
 * A class scheduling delayed push of transactions
 */
class TransactionsScheduler {
	declare rpcClient: DojoRpcClient;
	constructor() {
		this.rpcClient = createRpcClient();
	}

	/**
	 * Schedule a set of transactions
	 * according to a given sequential script
	 */
	async schedule(script: ScheduledTxScriptEntry[]): Promise<void> {
		// Check script length
		if (script.length > keys.txsScheduler.maxNbEntries)
			throw errors.body.SCRIPTSIZE;
		if (script.length === 0) throw errors.body.NOSCRIPT;

		// Order transactions by increasing hop values and nlocktime
		script.sort((a, b) => a.hop - b.hop || a.nlocktime - b.nlocktime);

		// Get the height of last block seen
		const info = await this.rpcClient.getblockchaininfo();
		const lastHeight = info.blocks;

		// Get the nLockTime associated to the first transaction
		const nltTx0 = script[0].nlocktime;

		// Check that nltTx0 is in allowed range of blocks
		if (nltTx0 > lastHeight + keys.txsScheduler.maxDeltaHeight)
			throw errors.pushtx.SCHEDULED_TOO_FAR;

		// Compute base height for this script
		const baseHeight = Math.max(lastHeight, nltTx0);

		// Iterate over the transactions for a few validations
		let lastHopProcessed = -1;
		let lastLockTimeProcessed = -1;
		const faults: StrictModeFault[] = [];

		for (const entry of script) {
			// Compute delta height (entry.nlocktime - nltTx0)
			entry.delta = entry.nlocktime - nltTx0;
			// Check that delta is in allowed range
			if (entry.delta > keys.txsScheduler.maxDeltaHeight)
				throw errors.pushtx.SCHEDULED_TOO_FAR;
			// Decode the transaction
			const tx = bitcoin.Transaction.fromHex(entry.tx);
			// Check that nlocktimes are matching
			if (!(tx.locktime && tx.locktime === entry.nlocktime)) {
				const message = `TransactionsScheduler.schedule() : nLockTime mismatch : ${tx.locktime} - ${entry.nlocktime}`;
				Logger.error(null, `PushTx : ${message}`);
				throw errors.pushtx.NLOCK_MISMATCH;
			}
			// Check that order of hop and nlocktime values are consistent
			if (
				entry.hop !== lastHopProcessed &&
				entry.nlocktime < lastLockTimeProcessed
			)
				throw errors.pushtx.SCHEDULED_BAD_ORDER;
			// Enforce strcit_mode_vouts if required
			const vouts = entry.strict_mode_vouts;
			if (vouts) {
				if (vouts.some((vout) => Number.isNaN(vout))) throw errors.txout.VOUT;
				if (vouts.length > 0) {
					const faultsTx = await pushTxProcessor.enforceStrictModeVouts(
						entry.tx,
						vouts,
					);
					if (faultsTx.length > 0) {
						const txid = bitcoin.Transaction.fromHex(entry.tx).getId();
						for (const vout of faultsTx) {
							faults.push({
								txid: txid,
								hop: entry.hop,
								vouts: vout,
							});
						}
					}
				}
			}
			// Prepare verification of next hop
			lastHopProcessed = entry.hop;
			lastLockTimeProcessed = entry.nlocktime;
			// Update scheduled height if needed
			if (baseHeight !== nltTx0) entry.nlocktime = baseHeight + entry.delta;
		}

		// Return if strict_mode_vout has detected errors
		if (faults.length > 0) {
			throw {
				message: {
					message: faults,
					code: errors.pushtx.VIOLATION_STRICT_MODE_VOUTS,
				},
			};
		}

		let parentTxid: string | null = null;
		let parentNlocktime = baseHeight;

		// Check if first transactions should be sent immediately
		while (
			script.length > 0 &&
			script[0].nlocktime <= lastHeight &&
			script[0].delta === 0
		) {
			await pushTxProcessor.pushTx(script[0].tx);
			const tx = bitcoin.Transaction.fromHex(script[0].tx);
			parentTxid = tx.getId();
			parentNlocktime = script[0].nlocktime;
			script.splice(0, 1);
		}

		// Store others transactions in database
		let parentId: number | null = null;

		for (const entry of script) {
			const tx = bitcoin.Transaction.fromHex(entry.tx);

			const objectTx = {
				txid: tx.getId(),
				rawTx: entry.tx,
				parentId: parentId,
				parentTxid: parentTxid,
				delay: entry.nlocktime - parentNlocktime, // Store delay relative to previous transaction
				trigger: entry.nlocktime,
			};

			parentId = await db.addScheduledTransaction(objectTx);
			Logger.info(
				`PushTx : Registered scheduled tx ${objectTx.txid} (trigger=${objectTx.trigger})`,
			);
			parentTxid = tx.getId();
			parentNlocktime = entry.nlocktime;
		}
	}
}

export default TransactionsScheduler;
