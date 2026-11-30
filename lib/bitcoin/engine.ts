/** Dojo policy and owned records over the upstream-shaped Rust Bitcoin bindings. */
import {
	Address,
	ChildNumber,
	CompressedPublicKey,
	Hash160,
	MessageSignature,
	Network,
	NetworkKind,
	PublicKey,
	Block as RustBlock,
	Transaction as RustTransaction,
	ScriptBuf,
	Sha256Hash,
	sign_message,
	WitnessProgram,
	XOnlyPublicKey,
	Xpub,
} from "@dojo-tools/rust-bitcoin-wasm";
import { base64, bech32, bech32m, createBase58check } from "@scure/base";
import network from "./network.js";

export interface HdNode {
	xpub: string;
	index: number;
	depth: number;
}
export type HdNodes = [HdNode, HdNode, HdNode];
export interface DerivedAddress {
	chain: number;
	index: number;
	address: string;
}
const activeNetwork = () =>
	network.network.bech32 === "tb" ? Network.Testnet : Network.Bitcoin;
const base58check = createBase58check((bytes: Uint8Array) => {
	using hash = Sha256Hash.hash(bytes);
	return hash.to_byte_array();
});

function fromHex(hex: string): Buffer {
	if (typeof hex !== "string" || hex.length === 0 || hex.length % 2 !== 0) {
		throw new Error("Invalid Bitcoin hex");
	}
	const bytes = Buffer.from(hex, "hex");
	// Buffer stops at the first invalid pair. A length check rejects truncation
	// without scanning a large block twice.
	if (bytes.length * 2 !== hex.length) throw new Error("Invalid Bitcoin hex");
	return bytes;
}

/** Only the five script types indexed by Dojo become addresses. */
function supportedAddress(
	script: ScriptBuf,
	net = activeNetwork(),
): string | null {
	if (
		!(
			script.is_p2pkh() ||
			script.is_p2sh() ||
			script.is_p2wpkh() ||
			script.is_p2wsh() ||
			script.is_p2tr()
		)
	)
		return null;
	if (script.is_p2tr()) {
		// Preserve bitcoinjs's rejection of Taproot output keys that are not curve points.
		try {
			const key = XOnlyPublicKey.from_slice(script.as_bytes().subarray(2));
			key.free();
		} catch {
			return null;
		}
	}
	using address = Address.from_script(script, net);
	return address.to_string();
}

/** Keep only JS-owned bytes until the tracker needs this output's address. */
function transactionOutput(script: Buffer, value: number, net: Network) {
	let address: string | null | undefined;
	return {
		script,
		value,
		get address(): string | null {
			if (address === undefined) {
				using nativeScript = ScriptBuf.from_bytes(script);
				address = supportedAddress(nativeScript, net);
			}
			return address;
		},
	};
}

/** Snapshot the borrowed Rust transaction, releasing every owned child getter. */
export class Transaction {
	readonly version: number;
	readonly locktime: number;
	readonly ins: { hash: Buffer; index: number; sequence: number }[];
	readonly outs: { script: Buffer; value: number; address: string | null }[];
	private readonly txid: string;
	constructor(tx: RustTransaction) {
		using txid = tx.compute_txid();
		this.txid = txid.to_string();
		this.version = tx.version;
		this.locktime = tx.lock_time;
		const inputs = tx.input;
		try {
			this.ins = inputs.map((input) => {
				using previous = input.previous_output;
				using hash = previous.txid;
				return {
					hash: Buffer.from(hash.to_byte_array()),
					index: previous.vout,
					sequence: input.sequence,
				};
			});
		} finally {
			for (const input of inputs) input.free();
		}
		const net = activeNetwork();
		const outputs = tx.output;
		try {
			this.outs = outputs.map((output) => {
				using amount = output.value;
				const sats = amount.to_sat();
				if (sats > BigInt(Number.MAX_SAFE_INTEGER))
					throw new Error(
						"Output amount exceeds JavaScript safe integer range",
					);
				using script = output.script_pubkey;
				return transactionOutput(
					Buffer.from(script.as_bytes()),
					Number(sats),
					net,
				);
			});
		} finally {
			for (const output of outputs) output.free();
		}
	}
	static fromBuffer(bytes: Uint8Array): Transaction {
		using tx = RustTransaction.deserialize(bytes);
		return new Transaction(tx);
	}
	static fromHex(hex: string): Transaction {
		return Transaction.fromBuffer(fromHex(hex));
	}
	getId(): string {
		return this.txid;
	}
}

export function decodeBlock(hex: string) {
	using block = RustBlock.deserialize(fromHex(hex));
	using hash = block.block_hash();
	using header = block.header;
	using previous = header.prev_blockhash;
	const txdata = block.txdata;
	try {
		return {
			hash: hash.to_string(),
			timestamp: header.time,
			previousblockhash: previous.to_string(),
			transactions: txdata.map((tx) => new Transaction(tx)),
		};
	} finally {
		for (const tx of txdata) tx.free();
	}
}

const extendedKeyVersions = [
	[0x0488b21e, 0x049d7cb2, 0x04b24746],
	[0x043587cf, 0x044a5262, 0x045f1cf6],
];
export function translateXpub(xpub: string, targetType = 0): string {
	if (![0, 1, 2].includes(targetType))
		throw new Error("Invalid derivation type");
	const payload = Buffer.from(base58check.decode(xpub));
	if (payload.length !== 78)
		throw new Error("Invalid extended public key length");
	const version = payload.readUInt32BE(0);
	const versions = extendedKeyVersions.find((versions) =>
		versions.includes(version),
	);
	if (!versions) throw new Error("Invalid extended public key version");
	payload.writeUInt32BE(versions[targetType], 0);
	return base58check.encode(payload);
}
function checkedXpub(value: string): Xpub {
	const node = Xpub.from_str(translateXpub(value));
	const expected =
		activeNetwork() === Network.Bitcoin ? NetworkKind.Main : NetworkKind.Test;
	if (node.network !== expected) {
		node.free();
		throw new Error("Wrong extended public key network");
	}
	return node;
}
function nodeRecord(node: Xpub): HdNode {
	using index = node.child_number;
	return { xpub: node.to_string(), index: index.to_u32(), depth: node.depth };
}
export function inspectXpub(value: string): HdNodes {
	using node = checkedXpub(value);
	using externalIndex = ChildNumber.from_normal_idx(0);
	using internalIndex = ChildNumber.from_normal_idx(1);
	using external = node.ckd_pub(externalIndex);
	using internal = node.ckd_pub(internalIndex);
	return [nodeRecord(external), nodeRecord(internal), nodeRecord(node)];
}
function keyAddress(key: PublicKey, type: number): string {
	if (type === 0) {
		using address = Address.p2pkh(key, activeNetwork());
		return address.to_string();
	}
	// The binding can compress an uncompressed key; Dojo's SegWit API rejects it.
	if (!key.compressed)
		throw new Error("SegWit requires a compressed public key");
	using compressed = CompressedPublicKey.from_slice(key.to_bytes());
	using address =
		type === 1
			? Address.p2shwpkh(compressed, activeNetwork())
			: Address.p2wpkh(compressed, activeNetwork());
	return address.to_string();
}
export function deriveAddresses(
	node: HdNode,
	chain: number,
	indices: number[],
	type: number,
	postmix = false,
): DerivedAddress[] {
	if (!Number.isInteger(chain) || chain < 0 || chain > 1)
		throw new Error("Invalid chain");
	if (![0, 1, 2].includes(type)) throw new Error("Invalid derivation type");
	if (
		indices.some(
			(index) => !Number.isInteger(index) || index < 0 || index >= 2 ** 31,
		)
	)
		throw new Error("Invalid derivation index");
	using parent = checkedXpub(node.xpub);
	const addresses: DerivedAddress[] = [];
	const extra: DerivedAddress[] = [];
	for (const index of indices) {
		using childIndex = ChildNumber.from_normal_idx(index);
		using child = parent.ckd_pub(childIndex);
		using compressed = child.to_pub();
		using key = PublicKey.from_slice(compressed.to_bytes());
		addresses.push({ chain, index, address: keyAddress(key, type) });
		if (postmix)
			for (const kind of [0, 1])
				extra.push({ chain, index, address: keyAddress(key, kind) });
	}
	return addresses.concat(extra);
}
export function publicKeyAddress(bytes: Uint8Array, type: number): string {
	if (![0, 1, 2].includes(type)) throw new Error("Invalid derivation type");
	using key = PublicKey.from_slice(bytes);
	return keyAddress(key, type);
}
export function scriptAddress(bytes: Uint8Array): string | null {
	using script = ScriptBuf.from_bytes(bytes);
	return supportedAddress(script);
}
export function addressScript(value: string): Buffer {
	using unchecked = Address.from_str(value);
	using address = unchecked.require_network(activeNetwork());
	using script = address.script_pubkey();
	const bytes = Buffer.from(script.as_bytes());
	if (bytes[0] === 0x51 && supportedAddress(script) === null)
		throw new Error("Invalid Taproot address");
	return bytes;
}
export function electrumScriptHash(address: string): string {
	using hash = Sha256Hash.hash(addressScript(address));
	return Buffer.from(hash.to_byte_array()).reverse().toString("hex");
}
function decodeWitness(value: string) {
	const decoded = bech32.decodeUnsafe(value) || bech32m.decode(value);
	const version = decoded.words[0];
	// Require BIP173 for version zero, BIP350 for other witness versions.
	if (version === 0) bech32.decode(value);
	else bech32m.decode(value);
	using program = new WitnessProgram(
		version,
		bech32.fromWords(decoded.words.slice(1)),
	);
	return { version, bytes: Buffer.from(program.program()) };
}
export function witnessProgram(value: string): string {
	// Unlike Address.from_str, this helper also accepts other valid address HRPs.
	return decodeWitness(value).bytes.toString("hex");
}
export function verifyMessage(
	message: string,
	address: string,
	signature: string,
): boolean {
	try {
		const bytes = base64.decode(signature);
		if (bytes.length !== 65 || bytes[0] < 27 || bytes[0] > 42) return false;
		const flags = bytes[0] - 27;
		// Translate BIP137's address flags to the upstream legacy compression bit.
		bytes[0] = 27 + (flags & 3) + (flags & 12 ? 4 : 0);
		using parsed = MessageSignature.from_slice(bytes);
		using hash = sign_message.signed_msg_hash(message);
		using key = parsed.recover_pubkey(hash);
		using publicKeyHash = key.pubkey_hash();
		let actual = Buffer.from(publicKeyHash.to_byte_array());
		if (!(flags & 8))
			return actual.equals(base58check.decode(address).slice(1));
		if (!(flags & 4)) {
			using redeemHash = Hash160.hash(
				Buffer.concat([Buffer.from([0, 20]), actual]),
			);
			actual = Buffer.from(redeemHash.to_byte_array());
			return actual.equals(base58check.decode(address).slice(1));
		}
		const witness = decodeWitness(address);
		return witness.version === 0 && actual.equals(witness.bytes);
	} catch {
		return false;
	}
}
