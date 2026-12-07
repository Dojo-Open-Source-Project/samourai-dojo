/*!
 * tracker/mempool-buffer.js
 * Copyright © 2019 – Katana Cryptographic Ltd. All Rights Reserved.
 */

import type { Socket as ZmqSocket } from "zeromq/v5-compat.js";
import zmq from "zeromq/v5-compat.js";
import keysFile from "../keys/index.js";
import * as bitcoin from "../lib/bitcoin/engine.js";
import network from "../lib/bitcoin/network.js";
import {
	createRpcClient,
	type DojoRpcClient,
	type JSONType,
	type JSONValue,
	type RPCErrorResponse,
	type RPCSuccessResponse,
} from "../lib/bitcoind-rpc/rpc-client.js";
import db from "../lib/db/mysql-db-wrapper.js";
import Logger from "../lib/logger.js";
import util from "../lib/util.js";
import Transaction from "./transaction.js";
import TransactionsBundle from "./transactions-bundle.js";
import { TransactionsCache } from "./transactions-cache.js";

const keys = keysFile[
	network.key as keyof typeof keysFile
] as unknown as DojoConfig;

const isRpcErrorResponse = (
	response: RPCSuccessResponse | RPCErrorResponse,
): response is RPCErrorResponse => "error" in response;

const isJsonRecord = (value: JSONValue): value is JSONType =>
	value != null && typeof value === "object" && !Array.isArray(value);

/**
 * A class managing a buffer for the mempool
 */
class MempoolProcessor {
	declare client: DojoRpcClient;
	declare notifSock: ZmqSocket | null;
	declare mempoolBuffer: TransactionsBundle;
	declare txSock: ZmqSocket | null;
	declare pushTxSock: ZmqSocket | null;
	declare orchestratorSock: ZmqSocket | null;
	declare isActive: boolean;
	declare processingUnconfirmedTxs: boolean;
	declare checkUnconfirmedId: ReturnType<typeof setInterval> | null;
	declare processMempoolId: ReturnType<typeof setInterval> | null;
	/**
	 * Constructor
	 */
	constructor(notifSock?: ZmqSocket | null) {
		// RPC client
		this.client = createRpcClient();
		// ZeroMQ socket for notifications sent to others components
		this.notifSock = notifSock;
		// Mempool buffer
		this.mempoolBuffer = new TransactionsBundle();
		// ZeroMQ socket for bitcoind Txs messages
		this.txSock = null;
		// ZeroMQ socket for pushtx messages
		this.pushTxSock = null;
		// ZeroMQ socket for pushtx orchestrator messages
		this.orchestratorSock = null;
		// Flag indicating if processor should process the transactions
		// Processor is deactivated if the tracker is late
		// (priority is given to the blockchain processor)
		this.isActive = false;
		// Flag indicating that processing of unconfirmed transactions is currently running
		this.processingUnconfirmedTxs = false;
		this.checkUnconfirmedId = null;
		this.processMempoolId = null;
	}

	/**
	 * Start processing the mempool
	 */
	async start(): Promise<void> {
		this.checkUnconfirmedId = setInterval(
			() => this.checkUnconfirmed(),
			keys.tracker.unconfirmedTxsProcessPeriod,
		);

		this.processMempoolId = setInterval(
			() => this.processMempool(),
			keys.tracker.mempoolProcessPeriod,
		);

		this.initSockets();
		this.syncMempool();
		this.processMempool();

		/*this.displayStatsId = setInterval(_.bind(this.displayMempoolStats, this), 60000)
        await this.displayMempoolStats()*/
	}

	/**
	 * Stop processing
	 */
	stop(): void {
		if (this.checkUnconfirmedId != null) clearInterval(this.checkUnconfirmedId);
		if (this.processMempoolId != null) clearInterval(this.processMempoolId);
		//clearInterval(this.displayStatsId)

		this.txSock?.close();
		this.pushTxSock?.close();
		this.orchestratorSock?.close();
	}

	/**
	 * Initialiaze ZMQ sockets
	 */
	initSockets(): void {
		// Socket listening to pushTx
		this.pushTxSock = zmq.socket("sub");
		this.pushTxSock.connect(`tcp://127.0.0.1:${keys.ports.notifpushtx}`);
		this.pushTxSock.subscribe("pushtx");

		this.pushTxSock.on("message", (topic: Buffer, message: Buffer) => {
			switch (topic.toString()) {
				case "pushtx":
					this.onPushTx(message);
					break;
				default:
					Logger.info(`Tracker : ${topic.toString()}`);
			}
		});

		Logger.info("Tracker : Listening for pushTx");

		// Socket listening to pushTx Orchestrator
		this.orchestratorSock = zmq.socket("sub");
		this.orchestratorSock.connect(`tcp://127.0.0.1:${keys.ports.orchestrator}`);
		this.orchestratorSock.subscribe("pushtx");

		this.orchestratorSock.on("message", (topic: Buffer, message: Buffer) => {
			switch (topic.toString()) {
				case "pushtx":
					this.onPushTx(message);
					break;
				default:
					Logger.info(`Tracker : ${topic.toString()}`);
			}
		});

		Logger.info("Tracker : Listening for pushTx orchestrator");

		// Socket listening to bitcoind Txs messages
		this.txSock = zmq.socket("sub");
		this.txSock.connect(keys.bitcoind.zmqTx);
		this.txSock.subscribe("rawtx");

		this.txSock.on("message", (topic: Buffer, message: Buffer) => {
			switch (topic.toString()) {
				case "rawtx":
					this.onTx(message);
					break;
				default:
					Logger.info(`Tracker : ${topic.toString()}`);
			}
		});

		Logger.info("Tracker : Listening for mempool transactions");
	}

	/**
	 * Synchronizes the mempool by fetching the transaction IDs currently in the mempool.
	 */
	async syncMempool(): Promise<void> {
		// pause execution until mempool processing is active
		while (!this.isActive) {
			await util.delay(keys.tracker.mempoolProcessPeriod);
		}

		const mempoolResult = await this.client.getrawmempool();
		const mempoolTxIds = Array.isArray(mempoolResult) ? mempoolResult : [];

		const t0 = Date.now();
		Logger.info(
			`Tracker : Synchronizing Mempool (${mempoolTxIds.length} transactions)`,
		);

		const txIdLists = util.splitList(mempoolTxIds, 10);

		await util.asyncPool(5, txIdLists, async (txids) => {
			// filter out transactions already in cache and already in the DB
			const filteredTxIds = txids.filter(
				(txid) => !TransactionsCache.has(txid),
			);
			const dbTransactions = await db.getTransactionsIds(filteredTxIds);
			const freshTxIds = filteredTxIds.filter((txid) => !dbTransactions[txid]);

			if (freshTxIds.length === 0) return;

			const rpcRequests = freshTxIds.map((txid) => ({
				method: "getrawtransaction",
				params: { txid, verbose: false },
				id: txid,
			}));

			try {
				const txs = await this.client.batch(rpcRequests);

				for (const rtx of txs) {
					if (isRpcErrorResponse(rtx)) {
						Logger.info(
							`Tracker : MempoolProcessor.syncMempool() - transaction not in mempool: ${rtx.id}`,
						);
					} else if (typeof rtx.result === "string") {
						const tx = bitcoin.Transaction.fromHex(rtx.result);
						this.mempoolBuffer.addTransaction(tx);
					}
				}
			} catch (error) {
				Logger.error(error, "Tracker : MempoolProcessor.syncMempool()");
			}
		});

		const time = util.timePeriod((Date.now() - t0) / 1000, false);
		Logger.info(`Tracker : Mempool synchronization finished in ${time}`);
	}

	/**
	 * Process transactions from the mempool buffer
	 */
	async processMempool(): Promise<void> {
		// Refresh the isActive flag
		await this._refreshActiveStatus();

		const activeLbl = this.isActive ? "active" : "inactive";
		Logger.info(
			`Tracker : Processing ${activeLbl} Mempool (${this.mempoolBuffer.size()} transactions)`,
		);

		const currentMempool = this.mempoolBuffer.toArray();
		this.mempoolBuffer.clear();

		for (const mempoolTx of currentMempool) {
			if (!TransactionsCache.has(mempoolTx.txid)) {
				// Process the transaction
				const txCheck = await mempoolTx.checkTransaction();
				// Notify the transaction if needed
				if (txCheck && mempoolTx.doBroadcast) {
					this.notifyTx(mempoolTx.txid);
				}
			}
		}
	}

	/**
	 * On reception of a new transaction from bitcoind mempool
	 */
	onTx(buf: Buffer): void {
		if (this.isActive) {
			try {
				const tx = bitcoin.Transaction.fromBuffer(buf);
				this.mempoolBuffer.addTransaction(tx);
			} catch {
				Logger.error(
					undefined,
					`Tracker : MempoolProcessor.onTx() - rejected rawtx notification (${buf.length} bytes)`,
				);
			}
		}
	}

	/**
	 * On reception of a new transaction from /pushtx
	 */
	async onPushTx(buf: Buffer): Promise<void> {
		try {
			const pushedTx = bitcoin.Transaction.fromHex(buf.toString());
			const txid = pushedTx.getId();

			Logger.info(`Tracker : Processing tx for pushtx ${txid}`);

			if (!TransactionsCache.has(txid)) {
				// Process the transaction
				const tx = new Transaction(pushedTx);
				const txCheck = await tx.checkTransaction();
				// Notify the transaction if needed
				if (txCheck?.broadcast) this.notifyTx(txid);
			}
		} catch (error) {
			Logger.error(error, "Tracker : MempoolProcessor.onPushTx()");
			throw error;
		}
	}

	/**
	 * Notify a new transaction
	 */
	notifyTx(txid: string): void {
		// Real-time client updates for this transaction.
		// Any address input or output present in transaction
		// is a potential client to notify.
		if (this.notifSock) this.notifSock.send(["transaction", txid]);
	}

	/**
	 * Notify a new block
	 */
	notifyBlock(height?: number, hash?: string): void {
		// Notify clients of the block
		if (this.notifSock)
			this.notifSock.send([
				"block",
				JSON.stringify({ height: height, hash: hash }),
			]);
	}

	/**
	 * Check unconfirmed transactions
	 */
	async checkUnconfirmed(): Promise<void> {
		// check that processing isn't already running
		if (this.processingUnconfirmedTxs) return;

		const t0 = Date.now();

		Logger.info("Tracker : Processing unconfirmed transactions");

		const unconfirmedTxs = await db.getUnconfirmedTransactionIds();

		try {
			if (unconfirmedTxs.length > 0) {
				this.processingUnconfirmedTxs = true;

				const unconfirmedTxLists = util.splitList(unconfirmedTxs, 10);

				await util.asyncPool(5, unconfirmedTxLists, async (txList) => {
					const rpcRequests = txList.map((txid) => ({
						method: "getrawtransaction",
						params: { txid, verbose: true },
						id: txid,
					}));
					const txs = await this.client.batch(rpcRequests);

					return await util.parallelCall(txs, async (rtx) => {
						if (isRpcErrorResponse(rtx)) {
							const txid = String(rtx.id);
							Logger.info(
								`Tracker : MempoolProcessor.checkUnconfirmed() - transaction not in mempool: ${txid}`,
							);
							// Transaction not in mempool. Update LRU cache and database
							TransactionsCache.delete(txid);
							// TODO: Notify clients of orphaned transaction
							return db.deleteTransaction(txid);
						} else {
							if (
								!isJsonRecord(rtx.result) ||
								typeof rtx.result.blockhash !== "string"
							) {
								return null;
							}
							// Transaction is confirmed
							const block = await db.getBlockByHash(rtx.result.blockhash);
							if (block?.blockID) {
								Logger.info(`Tracker : Marking TXID ${rtx.id} confirmed`);
								return db.confirmTransactions([String(rtx.id)], block.blockID);
							}
						}
					});
				});
			}
		} catch (error) {
			Logger.error(error, "Tracker : MempoolProcessor.checkUnconfirmed()");
		} finally {
			this.processingUnconfirmedTxs = false;
		}

		// Logs
		const ntx = unconfirmedTxs.length;
		const dt = ((Date.now() - t0) / 1000).toFixed(1);
		const per = ntx === 0 ? 0 : ((Date.now() - t0) / ntx).toFixed(0);
		Logger.info(
			`Tracker : Finished processing unconfirmed transactions ${dt}s, ${ntx} tx, ${per}ms/tx`,
		);
	}

	/**
	 * Sets the isActive flag
	 * @private
	 */
	async _refreshActiveStatus(): Promise<void> {
		// Get highest header in the blockchain
		// Get highest block processed by the tracker
		try {
			const [highestBlock, blockHeight] = await Promise.all([
				db.getHighestBlock(),
				this.client.getblockcount(),
			]);

			if (highestBlock == null || highestBlock.blockHeight === 0) {
				this.isActive = false;
				return;
			}

			// Tolerate a delay of 6 blocks
			this.isActive =
				blockHeight >= network.ibdBlockHeight &&
				blockHeight <= highestBlock.blockHeight + 6;
		} catch (error) {
			Logger.error(error, "Tracker : MempoolProcessor._refreshActiveStatus()");
		}
	}

	/**
	 * Log mempool statistics
	 */
	displayMempoolStats(): void {
		Logger.info(`Tracker : Mempool Size: ${this.mempoolBuffer.size()}`);
	}
}

export default MempoolProcessor;
