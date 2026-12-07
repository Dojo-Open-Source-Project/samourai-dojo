import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import Logger from "../../lib/logger.js";
import MempoolProcessor from "../../tracker/mempool-processor.js";
import fixtures from "../fixtures/bitcoin.json" with { type: "json" };

vi.mock("zeromq/v5-compat.js", () => ({
	default: {
		socket: vi.fn(() =>
			Object.assign(new EventEmitter(), {
				connect: vi.fn(),
				subscribe: vi.fn(),
				close: vi.fn(),
			}),
		),
	},
}));
vi.mock("../../lib/bitcoind-rpc/rpc-client.js", () => ({
	createRpcClient: () => ({}),
}));
vi.mock("../../lib/db/mysql-db-wrapper.js", () => ({ default: {} }));

afterEach(() => vi.restoreAllMocks());

describe("Mempool rawtx notifications", () => {
	it("contains a malformed notification and buffers the next valid transaction", () => {
		vi.spyOn(Logger, "info").mockImplementation(() => {});
		const logError = vi.spyOn(Logger, "error").mockImplementation(() => {});
		const processor = new MempoolProcessor();
		processor.isActive = true;
		processor.initSockets();
		const socket = processor.txSock as unknown as EventEmitter;
		const topic = Buffer.from("rawtx");

		expect(() => socket.emit("message", topic, Buffer.alloc(0))).not.toThrow();
		expect(processor.mempoolBuffer.size()).toBe(0);
		expect(logError).toHaveBeenCalledExactlyOnceWith(
			undefined,
			"Tracker : MempoolProcessor.onTx() - rejected rawtx notification (0 bytes)",
		);

		const tx = fixtures.notifications[0];
		socket.emit("message", topic, Buffer.from(tx.raw, "hex"));
		expect(processor.mempoolBuffer.toArray().map((tx) => tx.txid)).toEqual([
			tx.txid,
		]);
		processor.stop();
	});
});
