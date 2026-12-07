#!/bin/bash
set -e

# Prevent excessive memory usage
export MALLOC_ARENA_MAX=1

# Generate RPC auth payload
BITCOIND_RPC_AUTH=$(./rpcauth.py $BITCOIND_RPC_USER $BITCOIND_RPC_PASSWORD)

echo "## Start bitcoind #############################"

bitcoind_options=(
  -datadir=/home/bitcoin/.bitcoin
  -printtoconsole=1
  -dbcache=$BITCOIND_DB_CACHE
  -disablewallet=1
  -dns=$BITCOIND_DNS
  -dnsseed=$BITCOIND_DNSSEED
  -uacomment="Samourai Dojo $DOJO_VERSION_TAG"
  -maxconnections=$BITCOIND_MAX_CONNECTIONS
  -maxmempool=$BITCOIND_MAX_MEMPOOL
  -mempoolexpiry=$BITCOIND_MEMPOOL_EXPIRY
  -minrelaytxfee=$BITCOIND_MIN_RELAY_TX_FEE
  -port=8333
  -proxy="${NET_DOJO_TOR_IPV4}:${TOR_SOCKS_PORT}"
  # The Tor container manages the onion service; Core does not need its control port.
  -listenonion=0
  -rpcallowip=0.0.0.0/0
  -rpcbind=$NET_DOJO_BITCOIND_IPV4
  -rpcport=28256
  -rpcthreads=$BITCOIND_RPC_THREADS
  -rpcmaxconnections=${BITCOIND_RPC_MAX_CONNECTIONS:-64}
  -rpcworkqueue=$BITCOIND_RPC_WORK_QUEUE
  -rpcauth=$BITCOIND_RPC_AUTH
  -server=1
  -txindex=1
  -privatebroadcast=1
  -zmqpubhashblock=tcp://0.0.0.0:9502
  -zmqpubrawtx=tcp://0.0.0.0:9501
)

if [ "$BITCOIND_PERSIST_MEMPOOL" == "on" ]; then
  bitcoind_options+=(-persistmempool=1)
fi

if [ "$BITCOIND_LISTEN_MODE" == "on" ]; then
  bitcoind_options+=(-listen=1)
  bitcoind_options+=(-bind="$NET_DOJO_BITCOIND_IPV4")
  bitcoind_options+=(-bind="$NET_DOJO_BITCOIND_IPV4:8334=onion")
  bitcoind_options+=(-externalip=$(cat /var/lib/tor/hsv3bitcoind/hostname))
fi

if [ "$BITCOIND_RPC_EXTERNAL" == "on" ]; then
  bitcoind_options+=(-zmqpubhashtx=tcp://0.0.0.0:9500)
  bitcoind_options+=(-zmqpubrawblock=tcp://0.0.0.0:9503)
  bitcoind_options+=(-zmqpubsequence=tcp://0.0.0.0:9504)
fi

if [ "$BITCOIND_BLOOM_FILTERS" == "on" ]; then
  bitcoind_options+=(-peerbloomfilters=1)
fi

if [ -n "$BITCOIND_BLOCKS_DIR" ]; then
  bitcoind_options+=(-blocksdir="/home/bitcoin/blocks")
fi

if [ "$COMMON_BTC_NETWORK" == "testnet" ]; then
  bitcoind_options+=(-testnet4)
fi

if [ "$BITCOIND_BAN_KNOTS" == "on" ]; then
    echo "Starting ban script background process"
    (
      sleep 600; # wait 10 minutes
      while true; do
        /ban-knots.sh
        sleep 600  # Run every 10 minutes
      done
    ) &

fi

exec bitcoind "${bitcoind_options[@]}"
