import { createHash } from "node:crypto";
import {
	Address,
	Block as RustBlock,
	Transaction as RustTransaction,
	ScriptBuf,
	TxIn,
	TxOut,
} from "@dojo-tools/rust-bitcoin-wasm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	addressScript,
	decodeBlock,
	deriveAddresses,
	electrumScriptHash,
	inspectXpub,
	publicKeyAddress,
	scriptAddress,
	Transaction,
	translateXpub,
	verifyMessage,
	witnessProgram,
} from "../../../lib/bitcoin/engine.js";
import network, { networks } from "../../../lib/bitcoin/network.js";
import fixtures from "../../fixtures/bitcoin.json" with { type: "json" };

const pubkey = Buffer.from(fixtures.publicKey, "hex");
const accountXpub = fixtures.account.xpub;
afterEach(() => {
	network.network = networks.testnet;
	vi.restoreAllMocks();
});

function transaction(witness: boolean) {
	return fixtures.transactions[witness ? 1 : 0];
}
function checkTransaction(tx: (typeof fixtures.transactions)[number]) {
	const parsed = Transaction.fromBuffer(Buffer.from(tx.raw, "hex"));
	expect(parsed.getId()).toBe(tx.txid);
	expect(parsed.version).toBe(tx.version);
	expect(parsed.locktime).toBe(tx.locktime);
	expect(parsed.ins).toEqual(
		tx.ins.map((input) => ({ ...input, hash: Buffer.from(input.hash, "hex") })),
	);
	expect(parsed.outs).toEqual(
		tx.outs.map((output) => ({
			...output,
			script: Buffer.from(output.script, "hex"),
		})),
	);
	for (const [index, output] of parsed.outs.entries()) {
		const expected = tx.outs[index].address;
		expect(scriptAddress(output.script)).toBe(expected);
		if (!expected) continue;
		expect(addressScript(expected)).toEqual(output.script);
		const hash = createHash("sha256")
			.update(output.script)
			.digest()
			.reverse()
			.toString("hex");
		expect(electrumScriptHash(expected)).toBe(hash);
	}
}

describe("Rust/WASM Bitcoin compatibility", () => {
	it("parses the historical genesis block and coinbase transaction", () => {
		const tx =
			"01000000010000000000000000000000000000000000000000000000000000000000000000ffffffff4d04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73ffffffff0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000";
		const header =
			"01000000" +
			"00".repeat(32) +
			"3ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a" +
			"29ab5f49ffff001d1dac2b7c";
		const block = decodeBlock(`${header}01${tx}`);
		expect(block.hash).toBe(
			"000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f",
		);
		expect(block.transactions[0].getId()).toBe(
			"4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
		);
		expect(block.transactions[0].ins[0].index).toBe(0xffffffff);
		expect(block.transactions[0].outs[0].value).toBe(5000000000);
		expect(block.transactions[0].outs[0].address).toBeNull(); // P2PK is intentionally not tracked.
	});

	it.each([false, true])(
		"decodes transactions and output addresses (witness=%s)",
		checkTransactionFixture,
	);
	function checkTransactionFixture(witness: boolean) {
		checkTransaction(transaction(witness));
	}

	it("decodes a whole block with the same IDs, header and transaction order", () => {
		const decoded = decodeBlock(fixtures.block.raw);
		expect(decoded.hash).toBe(fixtures.block.hash);
		expect(decoded.previousblockhash).toBe(fixtures.block.previousblockhash);
		expect(decoded.timestamp).toBe(fixtures.block.timestamp);
		expect(decoded.transactions.map((tx) => tx.getId())).toEqual(
			fixtures.transactions.map((tx) => tx.txid),
		);
		expect(decoded.transactions[1].outs[0].address).toBe(
			fixtures.transactions[1].outs[0].address,
		);
	});

	it("rejects malformed, truncated and trailing transaction/block bytes", () => {
		const raw = Buffer.from(transaction(true).raw, "hex");
		for (const bytes of [
			Buffer.alloc(0),
			raw.subarray(0, -1),
			Buffer.concat([raw, Buffer.from([0])]),
		]) {
			expect(() => Transaction.fromBuffer(bytes)).toThrow();
		}
		for (const hex of ["", "a", "zz", "01xx"])
			expect(() => Transaction.fromHex(hex)).toThrow();
		expect(() => decodeBlock(raw.toString("hex"))).toThrow();
	});

	it("rejects invalid hex even after a complete valid payload", () => {
		for (const [hex, decode] of [
			[transaction(true).raw, Transaction.fromHex],
			[fixtures.block.raw, decodeBlock],
		] as const) {
			for (const invalid of [
				`${hex}zz`,
				`${hex}  `,
				`${hex}\n\r`,
				`${hex}\0\0`,
				`${hex}0`,
				`${hex.slice(0, 10)}g0${hex.slice(12)}`,
				`0x${hex}`,
			])
				expect(() => decode(invalid)).toThrow("Invalid Bitcoin hex");
		}
		expect(
			Transaction.fromHex(transaction(true).raw.toUpperCase()).getId(),
		).toBe(transaction(true).txid);
		expect(decodeBlock(fixtures.block.raw.toUpperCase()).hash).toBe(
			fixtures.block.hash,
		);
	});

	it("derives an output address only on first access, after releasing the parsed transaction", () => {
		const convert = vi.spyOn(Address, "from_script");
		const createScript = vi.spyOn(ScriptBuf, "from_bytes");
		const disposeTx = vi.spyOn(RustTransaction.prototype, Symbol.dispose);
		const tx = Transaction.fromHex(transaction(true).raw);
		expect(disposeTx).toHaveBeenCalledTimes(1);
		expect(convert).not.toHaveBeenCalled();
		expect(createScript).not.toHaveBeenCalled();
		const disposeScript = vi.spyOn(ScriptBuf.prototype, Symbol.dispose);
		expect(tx.outs[0].address).toBe(transaction(true).outs[0].address);
		expect(tx.outs[0].address).toBe(transaction(true).outs[0].address);
		expect(convert).toHaveBeenCalledTimes(1);
		expect(createScript).toHaveBeenCalledTimes(1);
		expect(disposeScript).toHaveBeenCalledTimes(1);
	});

	it("memoizes unsupported output addresses as null", () => {
		const createScript = vi.spyOn(ScriptBuf, "from_bytes");
		const tx = Transaction.fromHex(transaction(true).raw);
		const output = tx.outs.at(-1);
		expect(output.address).toBeNull();
		expect(output.address).toBeNull();
		expect(createScript).toHaveBeenCalledTimes(1);
	});

	it("retains the decoding network for deferred address conversion", () => {
		const tx = Transaction.fromHex(transaction(true).raw);
		network.network = networks.bitcoin;
		expect(tx.outs[0].address).toBe(transaction(true).outs[0].address);
	});

	it("rejects amounts that JavaScript cannot represent exactly", () => {
		const raw = Buffer.from(transaction(false).raw, "hex");
		// One input, no scriptSig: the first output amount starts at byte 47.
		raw.writeBigUInt64LE(2n ** 53n, transaction(false).firstOutputOffset);
		expect(() => Transaction.fromBuffer(raw)).toThrow(/safe integer/);
	});

	it("releases every input/output handle and the parsed parent on an amount error", () => {
		const raw = Buffer.from(transaction(false).raw, "hex");
		raw.writeBigUInt64LE(2n ** 53n, transaction(false).firstOutputOffset);
		const parentDispose = vi.spyOn(RustTransaction.prototype, Symbol.dispose);
		const inputFree = vi.spyOn(TxIn.prototype, "free");
		const outputFree = vi.spyOn(TxOut.prototype, "free");
		expect(() => Transaction.fromBuffer(raw)).toThrow(/safe integer/);
		expect(parentDispose).toHaveBeenCalledTimes(1);
		expect(inputFree).toHaveBeenCalledTimes(1);
		expect(outputFree).toHaveBeenCalledTimes(6);
		// A failed conversion must leave the shared WASM instance usable.
		expect(
			Transaction.fromBuffer(Buffer.from(transaction(true).raw, "hex")).getId(),
		).toBe(transaction(true).txid);
	});

	it("releases all block transactions when a later transaction fails conversion", () => {
		const raw = Buffer.from(fixtures.block.raw, "hex");
		raw.writeBigUInt64LE(
			2n ** 53n,
			81 +
				transaction(false).raw.length / 2 +
				transaction(true).firstOutputOffset,
		);
		const blockDispose = vi.spyOn(RustBlock.prototype, Symbol.dispose);
		const txFree = vi.spyOn(RustTransaction.prototype, "free");
		expect(() => decodeBlock(raw.toString("hex"))).toThrow(/safe integer/);
		expect(blockDispose).toHaveBeenCalledTimes(1);
		expect(txFree).toHaveBeenCalledTimes(2);
	});

	it("copies tracker records without consuming a caller-owned Rust transaction", () => {
		const original = transaction(true);
		using native = RustTransaction.deserialize(
			Buffer.from(original.raw, "hex"),
		);
		const decoded = new Transaction(native);
		expect(decoded.getId()).toBe(original.txid);
		expect(Buffer.from(native.serialize())).toEqual(
			Buffer.from(original.raw, "hex"),
		);
	});

	it("preserves Dojo's compressed-key and Taproot filtering policies", () => {
		const uncompressed = Buffer.from(fixtures.uncompressedPublicKey, "hex");
		expect(publicKeyAddress(uncompressed, 0)).toBe(
			fixtures.uncompressedAddress,
		);
		for (const type of [1, 2])
			expect(() => publicKeyAddress(uncompressed, type)).toThrow(/compressed/);
		expect(
			scriptAddress(
				Buffer.concat([Buffer.from([0x51, 32]), Buffer.alloc(32, 0xff)]),
			),
		).toBeNull();
		expect(() => addressScript(fixtures.addresses.invalidTaproot)).toThrow(
			/Taproot/,
		);
		expect(() => addressScript(fixtures.addresses.unsupportedV1)).toThrow(
			/Taproot/,
		);
	});

	it("decodes witness programs independently of the configured network or HRP", () => {
		const program = Buffer.alloc(20, 1).toString("hex");
		expect(witnessProgram(fixtures.addresses.customHrp)).toBe(program);
		expect(witnessProgram(fixtures.addresses.mainHrp)).toBe(program);
		expect(() => witnessProgram(fixtures.uncompressedAddress)).toThrow();
	});

	it("normalizes all extended public key versions and preserves account metadata", () => {
		const nodes = inspectXpub(accountXpub);
		expect(nodes[2]).toEqual({
			xpub: accountXpub,
			index: fixtures.account.index,
			depth: fixtures.account.depth,
		});
		for (const type of [0, 1, 2]) {
			const encoded = translateXpub(accountXpub, type);
			expect(translateXpub(encoded)).toBe(accountXpub);
			expect(inspectXpub(encoded)).toEqual(nodes);
		}
		expect(() => inspectXpub(accountXpub.slice(0, -1))).toThrow();
		expect(() => inspectXpub(fixtures.account.privateKey)).toThrow();
		network.network = networks.bitcoin;
		expect(() => inspectXpub(accountXpub)).toThrow(/network/);
		const main = fixtures.account.mainXpub;
		for (const type of [0, 1, 2])
			expect(translateXpub(translateXpub(main, type))).toBe(main);
	});

	it.each([0, 1, 2])(
		"derives a batch of BIP44/49/84 addresses with duplicates and sparse indices (type=%s)",
		(type) => {
			const indices = fixtures.account.indices;
			const nodes = inspectXpub(accountXpub);
			const derived = deriveAddresses(nodes[1], 1, indices, type, true);
			expect(derived).toEqual([
				...indices.map((index, position) => ({
					chain: 1,
					index,
					address: fixtures.account.addresses[type][position],
				})),
				...indices.flatMap((index, position) =>
					[0, 1].map((kind) => ({
						chain: 1,
						index,
						address: fixtures.account.addresses[kind][position],
					})),
				),
			]);
			expect(deriveAddresses(nodes[0], 0, [], type)).toEqual([]);
			for (const index of [-1, 0.5, 2 ** 31, NaN, Infinity])
				expect(() => deriveAddresses(nodes[0], 0, [index], type)).toThrow();
		},
	);

	it("checks address networks and ignores unsupported scripts", () => {
		for (const type of [-1, 3, 256, NaN])
			expect(() => publicKeyAddress(pubkey, type)).toThrow();
		const main = fixtures.addresses.mainWitness;
		expect(() => addressScript(main)).toThrow();
		for (const bytes of [[], [0x51], [0x6a], [0x52, 2, 1, 1]])
			expect(scriptAddress(Buffer.from(bytes))).toBeNull();
		network.network = networks.bitcoin;
		expect(publicKeyAddress(pubkey, 2)).toBe(main);
		expect(addressScript(main)).toEqual(
			Buffer.from(fixtures.addresses.mainWitnessScript, "hex"),
		);
	});

	it("verifies compressed, uncompressed and BIP137 signatures with legacy behavior", () => {
		for (const { message, address, signature } of fixtures.signatures) {
			expect(verifyMessage(message, address, signature)).toBe(true);
			expect(verifyMessage("wrong", address, signature)).toBe(false);
		}
		for (const signature of [
			"invalid",
			"",
			Buffer.alloc(65).toString("base64"),
		])
			expect(verifyMessage("Dojo", "bad", signature)).toBe(false);
	});
});
