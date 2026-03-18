const { expect } = require('chai');
const { ethers } = require('hardhat');

const tokens = (n) => {
  return ethers.utils.parseUnits(n.toString(), 'ether')
}

describe('GoldVault', () => {
  let deployer, user1, guardian, feeAccount
  let paxg, mg, mgtvToken, vault
  let accounts

  const FEE_DENOMINATOR = 100000
  const MG_PER_PAXG_X10 = 311035
  const fullFeeRate = 3690       // 3.69%
  const discountFeeRate = 369    // 0.369%
  const mgtvBurnRate = 100

  beforeEach(async () => {
    const Token = await ethers.getContractFactory('Token')
    const GoldVault = await ethers.getContractFactory('GoldVault')

    accounts = await ethers.getSigners()
    deployer = accounts[0]
    user1 = accounts[1]
    guardian = accounts[2]
    feeAccount = accounts[3]

    // Deploy tokens
    paxg = await Token.deploy('Pax Gold', 'PAXG', '1000000')
    mg = await Token.deploy('Milligram', 'MG', '10000000000')  // 10B supply
    mgtvToken = await Token.deploy('Milligram TV', 'MGTV', '1000000')

    // Deploy vault
    vault = await GoldVault.deploy(
      paxg.address,
      mg.address,
      mgtvToken.address,
      feeAccount.address,
      guardian.address,
      mgtvBurnRate
    )

    // Transfer entire MG supply to vault
    await mg.connect(deployer).transfer(vault.address, tokens(10000000000))

    // Give user1 some PAXG and MGTV
    await paxg.connect(deployer).transfer(user1.address, tokens(100))
    await mgtvToken.connect(deployer).transfer(user1.address, tokens(10000))
  })

  // ----------------------------------------------------------------
  // DEPLOYMENT
  // ----------------------------------------------------------------
  describe('Deployment', () => {
    it('tracks correct PAXG token', async () => {
      expect(await vault.paxg()).to.equal(paxg.address)
    })

    it('tracks correct MG token', async () => {
      expect(await vault.mg()).to.equal(mg.address)
    })

    it('tracks correct MGTV token', async () => {
      expect(await vault.mgtvToken()).to.equal(mgtvToken.address)
    })

    it('tracks correct fee account', async () => {
      expect(await vault.feeAccount()).to.equal(feeAccount.address)
    })

    it('tracks correct guardian', async () => {
      expect(await vault.guardian()).to.equal(guardian.address)
    })

    it('tracks correct MGTV burn rate', async () => {
      expect(await vault.mgtvBurnRate()).to.equal(mgtvBurnRate)
    })

    it('tracks correct fee rates', async () => {
      expect(await vault.fullFeeRate()).to.equal(fullFeeRate)
      expect(await vault.discountFeeRate()).to.equal(discountFeeRate)
    })

    it('has correct MG_PER_PAXG_X10 constant', async () => {
      expect(await vault.MG_PER_PAXG_X10()).to.equal(MG_PER_PAXG_X10)
    })

    it('vault holds MG supply', async () => {
      expect(await mg.balanceOf(vault.address)).to.equal(tokens(10000000000))
    })
  })

  // ----------------------------------------------------------------
  // MINTING
  // ----------------------------------------------------------------
  describe('Minting MG', () => {

    describe('Without MGTV (full fee 3.69%)', () => {
      let transaction, result

      beforeEach(async () => {
        // User1 approves PAXG to vault and mints
        await paxg.connect(user1).approve(vault.address, tokens(1))
        transaction = await vault.connect(user1).mint(tokens(1), false)
        result = await transaction.wait()
      })

      it('deposits 1 PAXG and receives correct MG minus fee', async () => {
        // 1 PAXG = 311035 / 10 = 31103.5 MG
        const mgAmount = tokens(1).mul(MG_PER_PAXG_X10).div(10)
        const feeAmount = mgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)
        const mgToUser = mgAmount.sub(feeAmount)

        expect(await mg.balanceOf(user1.address)).to.equal(mgToUser)
      })

      it('sends fee to treasury', async () => {
        const mgAmount = tokens(1).mul(MG_PER_PAXG_X10).div(10)
        const feeAmount = mgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)

        expect(await mg.balanceOf(feeAccount.address)).to.equal(feeAmount)
      })

      it('locks PAXG in vault', async () => {
        expect(await vault.totalPaxgLocked()).to.equal(tokens(1))
        expect(await paxg.balanceOf(user1.address)).to.equal(tokens(99))
      })

      it('emits Mint event', async () => {
        const event = result.events.find(e => e.event === 'Mint')
        expect(event).to.not.be.undefined
        expect(event.args.user).to.equal(user1.address)
        expect(event.args.paxgAmount).to.equal(tokens(1))
      })
    })

    describe('With MGTV (discount fee 0.369%)', () => {
      let transaction, result

      beforeEach(async () => {
        await paxg.connect(user1).approve(vault.address, tokens(1))
        await mgtvToken.connect(user1).approve(vault.address, tokens(10000))
        transaction = await vault.connect(user1).mint(tokens(1), true)
        result = await transaction.wait()
      })

      it('charges discount fee and burns MGTV', async () => {
        const mgAmount = tokens(1).mul(MG_PER_PAXG_X10).div(10)
        const feeAmount = mgAmount.mul(discountFeeRate).div(FEE_DENOMINATOR)
        const mgToUser = mgAmount.sub(feeAmount)
        const mgtvBurned = mgAmount.mul(mgtvBurnRate).div(FEE_DENOMINATOR)

        expect(await mg.balanceOf(user1.address)).to.equal(mgToUser)
        expect(await mg.balanceOf(feeAccount.address)).to.equal(feeAmount)

        // MGTV burned from user
        expect(await mgtvToken.balanceOf(user1.address)).to.equal(tokens(10000).sub(mgtvBurned))

        // Total supply decreased
        expect(await mgtvToken.totalSupply()).to.equal(tokens(1000000).sub(mgtvBurned))
      })

      it('emits Mint event with MGTV burned amount', async () => {
        const event = result.events.find(e => e.event === 'Mint')
        expect(event).to.not.be.undefined

        const mgAmount = tokens(1).mul(MG_PER_PAXG_X10).div(10)
        const mgtvBurned = mgAmount.mul(mgtvBurnRate).div(FEE_DENOMINATOR)
        expect(event.args.mgtvBurned).to.equal(mgtvBurned)
      })
    })

    describe('Failure', () => {
      it('rejects zero amount', async () => {
        await expect(
          vault.connect(user1).mint(0, false)
        ).to.be.revertedWith('Amount must be > 0')
      })

      it('fails without PAXG approval', async () => {
        await expect(
          vault.connect(user1).mint(tokens(1), false)
        ).to.be.reverted
      })

      it('fails with _useMgtv but no MGTV approval', async () => {
        await paxg.connect(user1).approve(vault.address, tokens(1))
        await expect(
          vault.connect(user1).mint(tokens(1), true)
        ).to.be.revertedWith('Insufficient allowance')
      })
    })
  })

  // ----------------------------------------------------------------
  // REDEEMING
  // ----------------------------------------------------------------
  describe('Redeeming PAXG', () => {

    beforeEach(async () => {
      // First mint some MG for user1
      await paxg.connect(user1).approve(vault.address, tokens(10))
      await vault.connect(user1).mint(tokens(10), false)
    })

    describe('Without MGTV (full fee 3.69%)', () => {
      let transaction, result
      let redeemMgAmount

      beforeEach(async () => {
        // Redeem a portion of MG back to PAXG
        redeemMgAmount = tokens(31103) // roughly 1 PAXG worth
        await mg.connect(user1).approve(vault.address, redeemMgAmount)
        transaction = await vault.connect(user1).redeem(redeemMgAmount, false)
        result = await transaction.wait()
      })

      it('returns PAXG minus fee', async () => {
        const paxgAmount = redeemMgAmount.mul(10).div(MG_PER_PAXG_X10)
        const feeAmount = paxgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)
        const paxgToUser = paxgAmount.sub(feeAmount)

        // user1 had 90 PAXG (100 - 10 deposited) + redeemed amount
        expect(await paxg.balanceOf(user1.address)).to.equal(tokens(90).add(paxgToUser))
      })

      it('sends PAXG fee to treasury', async () => {
        const paxgAmount = redeemMgAmount.mul(10).div(MG_PER_PAXG_X10)
        const feeAmount = paxgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)

        expect(await paxg.balanceOf(feeAccount.address)).to.equal(feeAmount)
      })

      it('emits Redeem event', async () => {
        const event = result.events.find(e => e.event === 'Redeem')
        expect(event).to.not.be.undefined
        expect(event.args.user).to.equal(user1.address)
        expect(event.args.mgAmount).to.equal(redeemMgAmount)
      })
    })

    describe('With MGTV (discount fee 0.369%)', () => {
      let transaction, result
      let redeemMgAmount

      beforeEach(async () => {
        redeemMgAmount = tokens(31103)
        await mg.connect(user1).approve(vault.address, redeemMgAmount)
        await mgtvToken.connect(user1).approve(vault.address, tokens(10000))
        transaction = await vault.connect(user1).redeem(redeemMgAmount, true)
        result = await transaction.wait()
      })

      it('charges discount fee and burns MGTV', async () => {
        const paxgAmount = redeemMgAmount.mul(10).div(MG_PER_PAXG_X10)
        const feeAmount = paxgAmount.mul(discountFeeRate).div(FEE_DENOMINATOR)
        const paxgToUser = paxgAmount.sub(feeAmount)
        const mgtvBurned = redeemMgAmount.mul(mgtvBurnRate).div(FEE_DENOMINATOR)

        expect(await paxg.balanceOf(user1.address)).to.equal(tokens(90).add(paxgToUser))
        expect(await paxg.balanceOf(feeAccount.address)).to.equal(feeAmount)
        expect(await mgtvToken.balanceOf(user1.address)).to.equal(tokens(10000).sub(mgtvBurned))
      })
    })

    describe('Failure', () => {
      it('rejects zero amount', async () => {
        await expect(
          vault.connect(user1).redeem(0, false)
        ).to.be.revertedWith('Amount must be > 0')
      })

      it('rejects amount too small to convert', async () => {
        // Very small MG amount that converts to 0 PAXG
        await mg.connect(user1).approve(vault.address, 1)
        await expect(
          vault.connect(user1).redeem(1, false)
        ).to.be.revertedWith('Amount too small')
      })
    })
  })

  // ----------------------------------------------------------------
  // VIEW FUNCTIONS
  // ----------------------------------------------------------------
  describe('View Functions', () => {
    it('getMgAmount returns correct conversion', async () => {
      // 1 PAXG = 31103.5 MG
      const result = await vault.getMgAmount(tokens(1))
      expect(result).to.equal(tokens(1).mul(MG_PER_PAXG_X10).div(10))
    })

    it('getPaxgAmount returns correct conversion', async () => {
      const mgAmount = tokens(31103)
      const result = await vault.getPaxgAmount(mgAmount)
      expect(result).to.equal(mgAmount.mul(10).div(MG_PER_PAXG_X10))
    })

    it('totalPaxgLocked returns vault PAXG balance', async () => {
      expect(await vault.totalPaxgLocked()).to.equal(0)

      // Mint some
      await paxg.connect(user1).approve(vault.address, tokens(5))
      await vault.connect(user1).mint(tokens(5), false)

      expect(await vault.totalPaxgLocked()).to.equal(tokens(5))
    })
  })

  // ----------------------------------------------------------------
  // GUARDIAN
  // ----------------------------------------------------------------
  describe('Guardian', () => {
    it('guardian can set MGTV burn rate', async () => {
      await vault.connect(guardian).setMgtvBurnRate(200)
      expect(await vault.mgtvBurnRate()).to.equal(200)
    })

    it('rejects non-guardian from setting burn rate', async () => {
      await expect(
        vault.connect(user1).setMgtvBurnRate(200)
      ).to.be.revertedWith('Only guardian')
    })
  })

  // ----------------------------------------------------------------
  // PRECISION TESTS
  // ----------------------------------------------------------------
  describe('Precision', () => {
    it('handles various PAXG amounts correctly', async () => {
      // Mint with 0.5 PAXG
      await paxg.connect(user1).approve(vault.address, tokens(0.5))
      await vault.connect(user1).mint(tokens(0.5), false)

      const mgAmount = tokens(0.5).mul(MG_PER_PAXG_X10).div(10)
      const feeAmount = mgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)
      const mgToUser = mgAmount.sub(feeAmount)

      expect(await mg.balanceOf(user1.address)).to.equal(mgToUser)
    })

    it('handles small PAXG amounts', async () => {
      // Mint with 0.01 PAXG
      await paxg.connect(user1).approve(vault.address, tokens(0.01))
      await vault.connect(user1).mint(tokens(0.01), false)

      const mgAmount = tokens(0.01).mul(MG_PER_PAXG_X10).div(10)
      const feeAmount = mgAmount.mul(fullFeeRate).div(FEE_DENOMINATOR)
      const mgToUser = mgAmount.sub(feeAmount)

      expect(await mg.balanceOf(user1.address)).to.equal(mgToUser)
    })
  })
})
