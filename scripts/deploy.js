const tokens = (n) => {
  return ethers.utils.parseUnits(n.toString(), 'ether')
}

// Workaround: ethers v5 crashes parsing contract creation tx responses on mainnet
// because the 'to' field is empty. We catch the error, grab the txHash, wait for
// the receipt, and recover the deployed contract address.
async function safeDeploy(factory, ...args) {
  try {
    const contract = await factory.deploy(...args)
    await contract.deployed()
    return contract
  } catch (e) {
    if (e.transactionHash) {
      console.log(`  tx: ${e.transactionHash}`)
      const receipt = await ethers.provider.waitForTransaction(e.transactionHash, 1)
      console.log(`  confirmed at: ${receipt.contractAddress}`)
      return factory.attach(receipt.contractAddress)
    }
    throw e
  }
}

async function safeSend(txPromise) {
  try {
    const tx = await txPromise
    await tx.wait()
  } catch (e) {
    if (e.transactionHash) {
      console.log(`  tx: ${e.transactionHash}`)
      await ethers.provider.waitForTransaction(e.transactionHash, 1)
      console.log(`  confirmed`)
    } else {
      throw e
    }
  }
}

async function main() {
  console.log(`Preparing deployment...\n`)

  // Fetch contract factories
  const Token = await ethers.getContractFactory('Token')
  const Exchange = await ethers.getContractFactory('Exchange')
  const GoldVault = await ethers.getContractFactory('GoldVault')

  // Fetch accounts
  const accounts = await ethers.getSigners()
  const treasury = process.env.TREASURY_ADDRESS
  const guardian = process.env.GUARDIAN_WALLET

  const { chainId } = await ethers.provider.getNetwork()

  console.log(`Deployer:  ${accounts[0].address}`)
  console.log(`Treasury:  ${treasury}`)
  console.log(`Guardian:  ${guardian}`)
  console.log(`Chain ID:  ${chainId}\n`)

  // Mainnet PAXG & USDT addresses
  const MAINNET_PAXG = '0x45804880De22913dAFE09f4980848ECE6EcbAf78'
  const MAINNET_USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7'

  let paxg, usdt

  if (chainId === 1) {
    // ETH mainnet: use existing PAXG & USDT
    paxg = await ethers.getContractAt('Token', MAINNET_PAXG)
    console.log(`PAXG (mainnet): ${paxg.address}`)
    usdt = await ethers.getContractAt('Token', MAINNET_USDT)
    console.log(`USDT (mainnet): ${usdt.address}`)
  } else {
    // Testnet/local: deploy mock tokens
    paxg = await safeDeploy(Token, 'Pax Gold', 'PAXG', '1000000')
    console.log(`PAXG Deployed to: ${paxg.address}`)

    usdt = await safeDeploy(Token, 'Tether USD', 'USDT', '1000000')
    console.log(`USDT Deployed to: ${usdt.address}`)
  }

  // Deploy MGTV (platform governance token — deflationary)
  const mgtv = await safeDeploy(Token, 'Milligram TV', 'MGTV', '1000000')
  console.log(`MGTV Deployed to: ${mgtv.address}`)

  // Deploy MG (gold-backed milligram token — 10B supply)
  const mg = await safeDeploy(Token, 'Milligram', 'MG', '10000000000')
  console.log(`MG Deployed to: ${mg.address}`)

  // Deploy GoldVault
  const vault = await safeDeploy(GoldVault,
    paxg.address,       // PAXG token
    mg.address,         // MG token
    mgtv.address,       // MGTV token
    treasury,           // fee account
    guardian            // guardian wallet
  )
  console.log(`GoldVault Deployed to: ${vault.address}`)

  // Transfer entire MG supply to vault
  await safeSend(mg.transfer(vault.address, tokens(10000000000)))
  console.log(`Transferred 10B MG to vault`)

  // Deploy Exchange
  const exchange = await safeDeploy(Exchange,
    treasury,           // fee account
    3690,               // fullFeeRate (3.69%)
    369,                // discountFeeRate (0.369%)
    mgtv.address,       // MGTV token
    100,                // mgtvBurnRate (tunable)
    guardian            // guardian wallet
  )
  console.log(`Exchange Deployed to: ${exchange.address}`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
