const tokens = (n) => {
  return ethers.utils.parseUnits(n.toString(), 'ether')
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
    paxg = await Token.deploy('Pax Gold', 'PAXG', '1000000')
    await paxg.deployed()
    console.log(`PAXG Deployed to: ${paxg.address}`)

    usdt = await Token.deploy('Tether USD', 'USDT', '1000000')
    await usdt.deployed()
    console.log(`USDT Deployed to: ${usdt.address}`)
  }

  // Deploy MGTV (platform governance token — deflationary)
  const mgtv = await Token.deploy('Milligram TV', 'MGTV', '1000000')
  await mgtv.deployed()
  console.log(`MGTV Deployed to: ${mgtv.address}`)

  // Deploy MG (gold-backed milligram token — 10B supply)
  const mg = await Token.deploy('Milligram', 'MG', '10000000000')
  await mg.deployed()
  console.log(`MG Deployed to: ${mg.address}`)

  // Deploy GoldVault
  const vault = await GoldVault.deploy(
    paxg.address,       // PAXG token
    mg.address,         // MG token
    mgtv.address,       // MGTV token
    treasury,           // fee account
    guardian,           // guardian wallet
    100                 // mgtvBurnRate (tunable)
  )
  await vault.deployed()
  console.log(`GoldVault Deployed to: ${vault.address}`)

  // Transfer entire MG supply to vault
  let transaction = await mg.transfer(vault.address, tokens(10000000000))
  await transaction.wait()
  console.log(`Transferred 10B MG to vault`)

  // Deploy Exchange
  const exchange = await Exchange.deploy(
    treasury,           // fee account
    3690,               // fullFeeRate (3.69%)
    369,                // discountFeeRate (0.369%)
    mgtv.address,       // MGTV token
    100,                // mgtvBurnRate (tunable)
    guardian            // guardian wallet
  )
  await exchange.deployed()
  console.log(`Exchange Deployed to: ${exchange.address}`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
