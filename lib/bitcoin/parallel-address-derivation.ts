/** Batched public derivation on worker threads; each worker owns its WASM instance. */
import workerPool from "workerpool";
import {
	type DerivedAddress,
	deriveAddresses as derive,
	inspectXpub,
} from "./engine.js";

interface DeriveAddressesMessage {
	xpub: string;
	chain: number;
	indices: number[];
	type: number;
	isPostmixChange: boolean;
}
function deriveAddresses(msg: DeriveAddressesMessage) {
	try {
		const nodes = inspectXpub(msg.xpub);
		if (msg.chain !== 0 && msg.chain !== 1) throw new Error("Invalid chain");
		return {
			status: "ok",
			addresses: derive(
				nodes[msg.chain],
				msg.chain,
				msg.indices,
				msg.type,
				msg.isPostmixChange,
			),
		};
	} catch (error) {
		return {
			status: "error",
			addresses: [] as DerivedAddress[],
			error: error instanceof Error ? error.message : String(error),
		};
	}
}
workerPool.worker({ deriveAddresses });
