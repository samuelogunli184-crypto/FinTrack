import {
  FiPlus,
  FiChevronRight,
  FiShield,
} from "react-icons/fi";

function ConnectedAccounts() {
  const accounts = [
    {
      bank: "GTBank",
      type: "Savings Account",
      balance: "₦85,000.00",
      initials: "GT",
    },
    {
      bank: "OPay",
      type: "Wallet",
      balance: "₦42,500.00",
      initials: "OP",
    },
    {
      bank: "Zenith Bank",
      type: "Current Account",
      balance: "₦22,500.00",
      initials: "ZB",
    },
  ];

  return (
    <section className="dashboard-panel accounts-panel">
      <div className="panel-header">
        <div>
          <p className="panel-label">YOUR MONEY</p>
          <h2>Connected accounts</h2>
        </div>

        <span className="account-count">
          {accounts.length} connected
        </span>
      </div>

      <div className="accounts-list">
        {accounts.map((account) => (
          <div className="account-item" key={account.bank}>
            <div className="bank-logo">
              {account.initials}
            </div>

            <div className="account-details">
              <strong>{account.bank}</strong>
              <span>{account.type}</span>
            </div>

            <div className="account-balance">
              {account.balance}
            </div>

            <FiChevronRight className="account-arrow" />
          </div>
        ))}
      </div>

      <button className="connect-account">
        <FiPlus />
        Connect another account
      </button>

      <div className="security-note">
        <FiShield />

        <span>
          Your banking credentials are never stored by FinTrack.
        </span>
      </div>
    </section>
  );
}

export default ConnectedAccounts;