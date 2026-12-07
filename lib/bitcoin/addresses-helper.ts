/*!
 * lib/bitcoin/addresses-helper.js
 * Copyright © 2019 – Katana Cryptographic Ltd. All Rights Reserved.
 */

import Logger from "../logger.js";
import {
	publicKeyAddress,
	scriptAddress,
	verifyMessage,
	witnessProgram,
} from "./engine.js";

const OPS = {
	OP_RETURN: 0x6a,
	OP_DUP: 0x76,
	OP_HASH160: 0xa9,
	OP_EQUALVERIFY: 0x88,
	OP_CHECKSIG: 0xac,
	OP_EQUAL: 0x87,
	OP_0: 0,
	OP_1: 0x51,
};

/**
 * A singleton providing Addresses helper functions
 */
class AddressesHelper {
	/**
	 * Derives a P2PKH from a public key
	 */
	p2pkhAddress(pubKeyBuffer: Buffer): string {
		return publicKeyAddress(pubKeyBuffer, 0);
	}

	/**
	 * Derives a P2WPKH-P2SH from a public key
	 */
	p2wpkhP2shAddress(pubKeyBuffer: Buffer): string {
		return publicKeyAddress(pubKeyBuffer, 1);
	}

	/**
	 * Derives a P2WPKH from a public key
	 */
	p2wpkhAddress(pubKeyBuffer: Buffer): string {
		return publicKeyAddress(pubKeyBuffer, 2);
	}

	/**
	 * Verify the signature of a given message
	 */
	verifySignature(msg: string, address: string, sig: string) {
		try {
			return verifyMessage(msg, address, sig);
		} catch {
			return false;
		}
	}

	/**
	 * Checks if a string seems like a supported pubkey
	 */
	isSupportedPubKey(str: string) {
		return str.length === 66 && (str.startsWith("02") || str.startsWith("03"));
	}

	/**
	 * Check if string is a Bech32 address
	 */
	isBech32(str: string) {
		try {
			witnessProgram(str);
			return true;
		} catch {
			return false;
		}
	}

	/**
	 * Get the script hash associated to a Bech32 address
	 */
	getScriptHashFromBech32(str: string) {
		try {
			return witnessProgram(str);
		} catch (error) {
			Logger.error(error, "AddressesHelper : getScriptHashFromBech32()");
			return null;
		}
	}

	/**
	 * Check if an output script is an OP_RETURN script
	 */
	isOPReturnScript(scriptpubkey: Buffer) {
		return scriptpubkey[0] === OPS.OP_RETURN;
	}

	/**
	 * Check if an output script is a P2PKH script
	 */
	isP2pkhScript(scriptpubkey: Buffer) {
		return (
			scriptpubkey.length === 25 &&
			scriptpubkey[0] === OPS.OP_DUP &&
			scriptpubkey[1] === OPS.OP_HASH160 &&
			scriptpubkey[2] === 0x14 &&
			scriptpubkey[23] === OPS.OP_EQUALVERIFY &&
			scriptpubkey[24] === OPS.OP_CHECKSIG
		);
	}

	/**
	 * Check if an output script is a P2SH script
	 */
	isP2shScript(scriptpubkey: Buffer) {
		return (
			scriptpubkey.length === 23 &&
			scriptpubkey[0] === OPS.OP_HASH160 &&
			scriptpubkey[1] === 0x14 &&
			scriptpubkey[22] === OPS.OP_EQUAL
		);
	}

	/**
	 * Check if an output script is a P2WPKH script
	 */
	isP2wpkhScript(scriptpubkey: Buffer) {
		return (
			scriptpubkey.length === 22 &&
			scriptpubkey[0] === OPS.OP_0 &&
			scriptpubkey[1] === 0x14
		);
	}

	/**
	 * Check if an output script is a P2WSH script
	 */
	isP2wshScript(scriptpubkey: Buffer) {
		return (
			scriptpubkey.length === 34 &&
			scriptpubkey[0] === OPS.OP_0 &&
			scriptpubkey[1] === 0x20
		);
	}

	/**
	 * Check if an output script is a P2TR script
	 */
	isP2trScript(scriptpubkey: Buffer) {
		return (
			scriptpubkey.length === 34 &&
			scriptpubkey[0] === OPS.OP_1 &&
			scriptpubkey[1] === 0x20
		);
	}

	/**
	 * Return the bitcoin address corresponding to an output script
	 */
	outputScript2Address(scriptpubkey: Buffer): string | null {
		try {
			return scriptAddress(scriptpubkey);
		} catch (error) {
			Logger.error(error, "AddressesHelper : outputScript2Address()");
		}

		return null;
	}
}

export default new AddressesHelper();
