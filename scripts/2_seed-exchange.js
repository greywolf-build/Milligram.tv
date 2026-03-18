const config = require('../src/config.json')

const tokens = (n) => {
  return ethers.utils.parseUnits(n.toString(), 'ether')
}

const wait = (seconds) => {
  const milliseconds = seconds * 1000
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function main() {
  const accounts = await ethers.getSigners()
  const { chainId } = await ethers.provider.getNetwork()
  console.log("Using chainId:", chainId)

  // Fetch deployed tokens
  const PAXG = await ethers.getContractAt('Token', config[chainId].PAXG.address)
  console.log(`PAXG fetched: ${PAXG.address}`)

  const USDT = await ethers.getContractAt('Token', config[chainId].USDT.address)
  console.log(`USDT fetched: ${USDT.address}`)

  const MG = await ethers.getContractAt('Token', config[chainId].MG.address)
  console.log(`MG fetched: ${MG.address}`)

  const MGTV = await ethers.getContractAt('Token', config[chainId].MGTV.address)
  console.log(`MGTV fetched: ${MGTV.address}`)

  // Fetch the deployed exchange & vault
  const exchange = await ethers.getContractAt('Exchange', config[chainId].exchange.address)
  console.log(`Exchange fetched: ${exchange.address}`)

  const vault = await ethers.getContractAt('GoldVault', config[chainId].goldVault.address)
  console.log(`GoldVault fetched: ${vault.address}\n`)

  const user1 = accounts[0]
  const user2 = accounts[1]
  let transaction, result

  // ---------------------------------------------------------------
  // Distribute tokens to user2
  // ---------------------------------------------------------------
  console.log('--- Distributing tokens ---')

  transaction = await USDT.connect(user1).transfer(user2.address, tokens(50000))
  await transaction.wait()
  console.log('Transferred 50,000 USDT to user2')

  transaction = await PAXG.connect(user1).transfer(user2.address, tokens(15))
  await transaction.wait()
  console.log('Transferred 15 PAXG to user2')

  // Distribute MGTV to both users for fee discounts
  transaction = await MGTV.connect(user1).transfer(user2.address, tokens(100000))
  await transaction.wait()
  console.log('Transferred 100,000 MGTV to user2\n')

  // ---------------------------------------------------------------
  // Mint MG from vault (both users deposit PAXG -> get MG)
  // ---------------------------------------------------------------
  console.log('--- Minting MG from vault ---')

  // user1 mints MG: approve PAXG to vault, then mint
  transaction = await PAXG.connect(user1).approve(vault.address, tokens(5))
  await transaction.wait()
  transaction = await vault.connect(user1).mint(tokens(5), false)
  await transaction.wait()
  console.log('User1 minted MG from 5 PAXG')

  // user2 mints MG
  transaction = await PAXG.connect(user2).approve(vault.address, tokens(5))
  await transaction.wait()
  transaction = await vault.connect(user2).mint(tokens(5), false)
  await transaction.wait()
  console.log('User2 minted MG from 5 PAXG\n')

  // ---------------------------------------------------------------
  // Deposit MG + USDT into exchange
  // ---------------------------------------------------------------
  console.log('--- Depositing to exchange ---')

  // user1 deposits MG
  let user1MgBalance = await MG.balanceOf(user1.address)
  transaction = await MG.connect(user1).approve(exchange.address, user1MgBalance)
  await transaction.wait()
  transaction = await exchange.connect(user1).depositToken(MG.address, user1MgBalance)
  await transaction.wait()
  console.log(`User1 deposited ${ethers.utils.formatEther(user1MgBalance)} MG`)

  // user1 deposits USDT
  transaction = await USDT.connect(user1).approve(exchange.address, tokens(30000))
  await transaction.wait()
  transaction = await exchange.connect(user1).depositToken(USDT.address, tokens(30000))
  await transaction.wait()
  console.log('User1 deposited 30,000 USDT')

  // user2 deposits MG
  let user2MgBalance = await MG.balanceOf(user2.address)
  transaction = await MG.connect(user2).approve(exchange.address, user2MgBalance)
  await transaction.wait()
  transaction = await exchange.connect(user2).depositToken(MG.address, user2MgBalance)
  await transaction.wait()
  console.log(`User2 deposited ${ethers.utils.formatEther(user2MgBalance)} MG`)

  // user2 deposits USDT
  transaction = await USDT.connect(user2).approve(exchange.address, tokens(30000))
  await transaction.wait()
  transaction = await exchange.connect(user2).depositToken(USDT.address, tokens(30000))
  await transaction.wait()
  console.log('User2 deposited 30,000 USDT\n')

  // ---------------------------------------------------------------
  // Seed filled orders — MG/USDT price action around ~$0.16
  //
  // Narrative: opens ~$0.159 -> rallies to $0.166 -> settles ~$0.164
  // ---------------------------------------------------------------
  console.log('--- Seeding filled orders ---')

  const trades = [
    // Opening ~$0.159
    { mg: '620', price: 0.1590, dir: 'sell' },
    { mg: '450', price: 0.1595, dir: 'sell' },
    { mg: '800', price: 0.1600, dir: 'buy'  },
    // Rally
    { mg: '300', price: 0.1605, dir: 'buy'  },
    { mg: '950', price: 0.1610, dir: 'buy'  },
    { mg: '400', price: 0.1625, dir: 'sell' },
    { mg: '550', price: 0.1620, dir: 'buy'  },
    // Pullback
    { mg: '700', price: 0.1605, dir: 'sell' },
    { mg: '250', price: 0.1588, dir: 'sell' },
    { mg: '1100', price: 0.1585, dir: 'buy'  },
    // Recovery
    { mg: '480', price: 0.1600, dir: 'buy'  },
    { mg: '850', price: 0.1615, dir: 'buy'  },
    { mg: '520', price: 0.1630, dir: 'sell' },
    { mg: '650', price: 0.1640, dir: 'buy'  },
    // Consolidation
    { mg: '380', price: 0.1620, dir: 'sell' },
    { mg: '750', price: 0.1610, dir: 'buy'  },
    { mg: '600', price: 0.1615, dir: 'buy'  },
    { mg: '420', price: 0.1618, dir: 'sell' },
    // Late rally
    { mg: '820', price: 0.1645, dir: 'buy'  },
    { mg: '350', price: 0.1655, dir: 'buy'  },
    { mg: '1000', price: 0.1660, dir: 'sell' },
    { mg: '500', price: 0.1658, dir: 'buy'  },
    // Settle
    { mg: '680', price: 0.1640, dir: 'sell' },
    { mg: '560', price: 0.1625, dir: 'sell' },
    { mg: '900', price: 0.1635, dir: 'buy'  },
    { mg: '730', price: 0.1645, dir: 'buy'  },
    { mg: '400', price: 0.1638, dir: 'sell' },
    { mg: '580', price: 0.1640, dir: 'buy'  },
  ]

  for (let i = 0; i < trades.length; i++) {
    const t = trades[i]
    const usdtAmount = (parseFloat(t.mg) * t.price).toFixed(4)
    let orderId

    if (t.dir === 'sell') {
      // user1 sells MG for USDT
      transaction = await exchange.connect(user1).makeOrder(
        USDT.address, tokens(usdtAmount), MG.address, tokens(t.mg)
      )
      result = await transaction.wait()
      orderId = result.events[0].args.id
      transaction = await exchange.connect(user2).fillOrder(orderId)
      await transaction.wait()
    } else {
      // user1 buys MG with USDT
      transaction = await exchange.connect(user1).makeOrder(
        MG.address, tokens(t.mg), USDT.address, tokens(usdtAmount)
      )
      result = await transaction.wait()
      orderId = result.events[0].args.id
      transaction = await exchange.connect(user2).fillOrder(orderId)
      await transaction.wait()
    }

    console.log(`Trade ${i + 1}/${trades.length}: ${t.mg} MG @ $${t.price} (${t.dir})`)
    await wait(3)
  }

  console.log('')

  // ---------------------------------------------------------------
  // Seed a cancelled order
  // ---------------------------------------------------------------
  console.log('--- Seeding cancelled order ---')

  transaction = await exchange.connect(user1).makeOrder(
    MG.address, tokens('500'), USDT.address, tokens('80')
  )
  result = await transaction.wait()
  const cancelId = result.events[0].args.id
  transaction = await exchange.connect(user1).cancelOrder(cancelId)
  await transaction.wait()
  console.log('Cancelled order seeded\n')

  await wait(3)

  // ---------------------------------------------------------------
  // Seed open orders — orderbook depth
  // ---------------------------------------------------------------
  console.log('--- Seeding orderbook ---')

  // Buy orders (bids) — user1 wants to buy MG below market
  const bids = [
    { mg: '500',  price: 0.1630 },
    { mg: '650',  price: 0.1620 },
    { mg: '800',  price: 0.1610 },
    { mg: '400',  price: 0.1600 },
    { mg: '950',  price: 0.1590 },
    { mg: '600',  price: 0.1580 },
    { mg: '700',  price: 0.1570 },
    { mg: '450',  price: 0.1560 },
    { mg: '1100', price: 0.1540 },
    { mg: '900',  price: 0.1520 },
  ]

  for (const bid of bids) {
    const usdtAmount = (parseFloat(bid.mg) * bid.price).toFixed(4)
    transaction = await exchange.connect(user1).makeOrder(
      MG.address, tokens(bid.mg), USDT.address, tokens(usdtAmount)
    )
    await transaction.wait()
    console.log(`Bid: ${bid.mg} MG @ $${bid.price}`)
    await wait(3)
  }

  // Sell orders (asks) — user2 wants to sell MG above market
  const asks = [
    { mg: '400',  price: 0.1650 },
    { mg: '550',  price: 0.1660 },
    { mg: '800',  price: 0.1670 },
    { mg: '450',  price: 0.1680 },
    { mg: '650',  price: 0.1700 },
    { mg: '950',  price: 0.1720 },
    { mg: '500',  price: 0.1740 },
    { mg: '700',  price: 0.1750 },
    { mg: '350',  price: 0.1760 },
    { mg: '1100', price: 0.1780 },
  ]

  for (const ask of asks) {
    const usdtAmount = (parseFloat(ask.mg) * ask.price).toFixed(4)
    transaction = await exchange.connect(user2).makeOrder(
      USDT.address, tokens(usdtAmount), MG.address, tokens(ask.mg)
    )
    await transaction.wait()
    console.log(`Ask: ${ask.mg} MG @ $${ask.price}`)
    await wait(3)
  }

  console.log('\nSeeding complete!')
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
