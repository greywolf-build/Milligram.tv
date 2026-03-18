// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.9;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./Token.sol";

contract GoldVault is ReentrancyGuard {
    Token public paxg;
    Token public mg;
    Token public mgtvToken;
    address public feeAccount;       // treasury
    address public guardian;

    uint256 public constant FEE_DENOMINATOR = 100000;
    uint256 public constant MG_PER_PAXG_X10 = 311035; // 31,103.5 * 10
    uint256 public fullFeeRate = 3690;       // 3.69%
    uint256 public discountFeeRate = 369;    // 0.369%
    uint256 public mgtvBurnRate;             // MGTV burn per unit

    event Mint(address indexed user, uint256 paxgAmount, uint256 mgAmount, uint256 fee, uint256 mgtvBurned);
    event Redeem(address indexed user, uint256 mgAmount, uint256 paxgAmount, uint256 fee, uint256 mgtvBurned);

    modifier onlyGuardian() {
        require(msg.sender == guardian, "Only guardian");
        _;
    }

    constructor(
        address _paxg,
        address _mg,
        address _mgtvToken,
        address _feeAccount,
        address _guardian,
        uint256 _mgtvBurnRate
    ) {
        paxg = Token(_paxg);
        mg = Token(_mg);
        mgtvToken = Token(_mgtvToken);
        feeAccount = _feeAccount;
        guardian = _guardian;
        mgtvBurnRate = _mgtvBurnRate;
    }

    // Deposit PAXG -> receive MG (minus fee)
    function mint(uint256 _paxgAmount, bool _useMgtv) external nonReentrant {
        require(_paxgAmount > 0, "Amount must be > 0");

        // Calculate MG equivalent
        uint256 mgAmount = (_paxgAmount * MG_PER_PAXG_X10) / 10;

        // Calculate fee
        uint256 feeRate = _useMgtv ? discountFeeRate : fullFeeRate;
        uint256 feeAmount = (mgAmount * feeRate) / FEE_DENOMINATOR;
        uint256 mgToUser = mgAmount - feeAmount;

        // Burn MGTV if using discount
        uint256 mgtvBurned = 0;
        if (_useMgtv) {
            mgtvBurned = (mgAmount * mgtvBurnRate) / FEE_DENOMINATOR;
            require(mgtvBurned > 0, "MGTV burn too small");
            require(mgtvToken.burnFrom(msg.sender, mgtvBurned), "MGTV burn failed");
        }

        // Transfer PAXG from user to vault
        require(paxg.transferFrom(msg.sender, address(this), _paxgAmount), "PAXG transfer failed");

        // Send MG to user (minus fee)
        require(mg.transfer(msg.sender, mgToUser), "MG transfer failed");

        // Send fee MG to treasury
        if (feeAmount > 0) {
            require(mg.transfer(feeAccount, feeAmount), "Fee transfer failed");
        }

        emit Mint(msg.sender, _paxgAmount, mgToUser, feeAmount, mgtvBurned);
    }

    // Burn MG -> receive PAXG back (minus fee)
    function redeem(uint256 _mgAmount, bool _useMgtv) external nonReentrant {
        require(_mgAmount > 0, "Amount must be > 0");

        // Calculate PAXG equivalent
        uint256 paxgAmount = (_mgAmount * 10) / MG_PER_PAXG_X10;
        require(paxgAmount > 0, "Amount too small");

        // Calculate fee (taken from PAXG returned)
        uint256 feeRate = _useMgtv ? discountFeeRate : fullFeeRate;
        uint256 feeAmount = (paxgAmount * feeRate) / FEE_DENOMINATOR;
        uint256 paxgToUser = paxgAmount - feeAmount;

        // Burn MGTV if using discount
        uint256 mgtvBurned = 0;
        if (_useMgtv) {
            mgtvBurned = (_mgAmount * mgtvBurnRate) / FEE_DENOMINATOR;
            require(mgtvBurned > 0, "MGTV burn too small");
            require(mgtvToken.burnFrom(msg.sender, mgtvBurned), "MGTV burn failed");
        }

        // Transfer MG from user to vault
        require(mg.transferFrom(msg.sender, address(this), _mgAmount), "MG transfer failed");

        // Send PAXG to user (minus fee)
        require(paxg.transfer(msg.sender, paxgToUser), "PAXG transfer failed");

        // Send fee PAXG to treasury
        if (feeAmount > 0) {
            require(paxg.transfer(feeAccount, feeAmount), "PAXG fee failed");
        }

        emit Redeem(msg.sender, _mgAmount, paxgToUser, feeAmount, mgtvBurned);
    }

    // View helpers
    function getMgAmount(uint256 _paxgAmount) external pure returns (uint256) {
        return (_paxgAmount * MG_PER_PAXG_X10) / 10;
    }

    function getPaxgAmount(uint256 _mgAmount) external pure returns (uint256) {
        return (_mgAmount * 10) / MG_PER_PAXG_X10;
    }

    function totalPaxgLocked() external view returns (uint256) {
        return paxg.balanceOf(address(this));
    }

    function setMgtvBurnRate(uint256 _newRate) external onlyGuardian {
        mgtvBurnRate = _newRate;
    }
}
