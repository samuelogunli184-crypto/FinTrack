import "./styles/LandingPage.css";
import { useState } from "react";
import { Link } from "react-router-dom";
import ThemeToggle from "../Theme/ThemeToggle";
import subscriptionPlans from "./subscriptionPlans";
import PaymentTrustMessage from "./PaymentTrustMessage";
import BrandLogo from "../Brand/BrandLogo";

const LandingPage = () => {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const closeMobileMenu = () => setMobileMenuOpen(false);
    return (
        <div className="fintrack-landing">
            {/* NAVBAR */}
            <header className="landing-navbar">
                <div className="landing-container nav-inner">

                    <div>
                        <a href="#" className="home-brand">
                            <BrandLogo alt="FinTrack home" />
                        </a>
                    </div>

                    <nav className="desktop-nav">
                        <a href="#features">Features</a>
                        <a href="#business">For Business</a>
                        <a href="#banks">Bank Linking</a>
                        <a href="#how-it-works">How It Works</a>
                        <Link to="/plans">Pricing</Link>
                    </nav>

                    <nav id="landing-mobile-nav" className={`mobile-nav${mobileMenuOpen ? " is-open" : ""}`} aria-label="Mobile navigation" aria-hidden={!mobileMenuOpen}>
                        <a href="#features" onClick={closeMobileMenu}>Features</a>
                        <a href="#business" onClick={closeMobileMenu}>For Business</a>
                        <a href="#banks" onClick={closeMobileMenu}>Bank Linking</a>
                        <a href="#how-it-works" onClick={closeMobileMenu}>How It Works</a>
                        <Link to="/plans" onClick={closeMobileMenu}>Pricing</Link>
                        <Link to="/plans?plan=free" className="nav-cta mobile-nav-cta" onClick={closeMobileMenu}>Get Started</Link>
                    </nav>

                    <div className="nav-actions">
                        <ThemeToggle className="landing-theme-toggle" />
                        <button
                            type="button"
                            className="mobile-menu-toggle"
                            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                            aria-expanded={mobileMenuOpen}
                            aria-controls="landing-mobile-nav"
                            onClick={() => setMobileMenuOpen(open => !open)}
                        >
                            <span></span><span></span><span></span>
                        </button>
                        <Link to="/auth?mode=login" className="login-link">
                            Log in
                        </Link>

                        <Link to="/plans?plan=free" className="nav-cta">
                            Get Started
                        </Link>
                    </div>
                </div>
            </header >

            <main>
                {/* HERO */}
                <section className="hero-section">
                    <div className="hero-orb orb-one"></div>
                    <div className="hero-orb orb-two"></div>

                    <div className="landing-container hero-grid">
                        <div className="hero-content">
                            <div className="hero-badge">
                                <span className="pulse-dot"></span>
                                One place for your financial picture
                            </div>

                            <h1>
                                Know where your money
                                <span> actually goes.</span>
                            </h1>

                            <p className="hero-description">
                                FinTrack helps you track income, expenses, transactions and
                                financial activity in one clear dashboard — so you can stop
                                guessing and start making decisions with your numbers.
                            </p>

                            <div className="hero-buttons">
                                <Link to="/plans?plan=free" className="primary-button">
                                    Start Tracking Free
                                    <span>→</span>
                                </Link>

                                <a href="#how-it-works" className="secondary-button">
                                    See how it works
                                </a>
                            </div>

                            <div className="hero-trust">
                                <div className="avatar-stack">
                                    <span>J</span>
                                    <span>A</span>
                                    <span>M</span>
                                    <span>+</span>
                                </div>

                                <div>
                                    <strong>Built for better financial visibility</strong>
                                    <small>
                                        Personal finances and growing businesses.
                                    </small>
                                </div>
                            </div>
                        </div>

                        {/* MOBILE DASHBOARD MOCKUP */}
                        <div className="hero-dashboard-wrapper">
                            <div className="dashboard-glow"></div>

                            <div className="hero-phone">
                                <div className="phone-frame">
                                    <div className="phone-speaker"></div>

                                    <div className="phone-screen">
                                        <div className="mobile-app-header">
                                            <div>
                                                <small>Good morning, Jester</small>
                                                <strong>Financial Overview</strong>
                                            </div>

                                            <div className="mobile-profile">J</div>
                                        </div>

                                        <div className="mobile-balance-card">
                                            <div className="mobile-balance-top">
                                                <span>Total Balance</span>
                                                <span className="mobile-balance-menu">•••</span>
                                            </div>

                                            <strong>₦150,000.00</strong>

                                            <div className="mobile-balance-change">
                                                ↑ 12.4% this month
                                            </div>
                                        </div>

                                        <div className="mobile-summary">
                                            <div className="mobile-stat">
                                                <span>Income</span>
                                                <strong className="income-text">₦200,000</strong>
                                                <small>This month</small>
                                            </div>

                                            <div className="mobile-stat">
                                                <span>Expenses</span>
                                                <strong className="expense-text">₦50,000</strong>
                                                <small>This month</small>
                                            </div>
                                        </div>

                                        <div className="mobile-chart-card">
                                            <div className="mobile-card-header">
                                                <div>
                                                    <small>Spending overview</small>
                                                    <strong>₦50,000</strong>
                                                </div>

                                                <span>This month</span>
                                            </div>

                                            <div className="mobile-chart">
                                                <div className="mobile-chart-grid">
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                </div>

                                                <div className="mobile-chart-line">
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                    <span></span>
                                                </div>

                                                <div className="mobile-chart-labels">
                                                    <span>01</span>
                                                    <span>05</span>
                                                    <span>10</span>
                                                    <span>15</span>
                                                    <span>20</span>
                                                    <span>25</span>
                                                    <span>30</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mobile-transactions">
                                            <div className="mobile-transactions-header">
                                                <div>
                                                    <small>Recent transactions</small>
                                                    <strong>Activity</strong>
                                                </div>

                                                <span>View all</span>
                                            </div>

                                            <div className="mobile-transaction">
                                                <div className="mobile-transaction-icon income-icon">
                                                    S
                                                </div>

                                                <div className="mobile-transaction-info">
                                                    <strong>Salary</strong>
                                                    <small>Today</small>
                                                </div>

                                                <b className="income-text">+₦200,000</b>
                                            </div>

                                            <div className="mobile-transaction">
                                                <div className="mobile-transaction-icon expense-icon">
                                                    F
                                                </div>

                                                <div className="mobile-transaction-info">
                                                    <strong>Food</strong>
                                                    <small>Yesterday</small>
                                                </div>

                                                <b className="expense-text">-₦8,500</b>
                                            </div>

                                            <div className="mobile-transaction">
                                                <div className="mobile-transaction-icon expense-icon">
                                                    T
                                                </div>

                                                <div className="mobile-transaction-info">
                                                    <strong>Transport</strong>
                                                    <small>Yesterday</small>
                                                </div>

                                                <b className="expense-text">-₦4,200</b>
                                            </div>
                                        </div>

                                        <div className="mobile-bottom-nav">
                                            <div className="mobile-nav-item active">
                                                <span>⌂</span>
                                                <small>Home</small>
                                            </div>

                                            <div className="mobile-nav-item">
                                                <span>↕</span>
                                                <small>Activity</small>
                                            </div>

                                            <div className="mobile-add-button">
                                                +
                                            </div>

                                            <div className="mobile-nav-item">
                                                <span>◔</span>
                                                <small>Analytics</small>
                                            </div>

                                            <div className="mobile-nav-item">
                                                <span>◎</span>
                                                <small>Accounts</small>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* PROBLEM */}
                <section className="problem-section">
                    <div className="landing-container problem-grid">
                        <div className="section-heading">
                            <span className="section-label">
                                THE PROBLEM
                            </span>

                            <h2>
                                Your money is moving.
                                <br />
                                <span>But can you see where?</span>
                            </h2>
                        </div>

                        <div className="problem-copy">
                            <p>
                                Money can move through bank accounts, cash payments,
                                transfers, subscriptions and everyday purchases without
                                giving you a clear picture of what is happening.
                            </p>

                            <p>
                                For individuals, that can make spending difficult to
                                understand. For businesses, it can make it harder to
                                see cash flow, expenses and financial performance.
                            </p>

                            <div className="problem-line">
                                <span>FinTrack</span>
                                <div></div>
                                <strong>One clearer financial picture.</strong>
                            </div>
                        </div>
                    </div>
                </section>

                {/* FEATURES */}
                <section className="features-section" id="features">
                    <div className="landing-container">
                        <div className="section-heading centered">
                            <span className="section-label">
                                FINANCIAL VISIBILITY
                            </span>

                            <h2>
                                Everything you need to
                                <br />
                                <span>understand your money.</span>
                            </h2>

                            <p>
                                FinTrack turns scattered financial activity into
                                information you can actually understand and use.
                            </p>
                        </div>

                        <div className="feature-grid">
                            <div className="feature-card feature-large">
                                <div className="feature-top">
                                    <span className="feature-number">01</span>
                                    <div className="feature-icon">₦</div>
                                </div>

                                <h3>Track your transactions</h3>

                                <p>
                                    Record income and expenses, organize your activity
                                    and keep your financial history in one place.
                                </p>

                                <div className="mini-transactions">
                                    <div>
                                        <span>Salary</span>
                                        <b className="income-text">+₦200,000</b>
                                    </div>

                                    <div>
                                        <span>Groceries</span>
                                        <b className="expense-text">-₦18,500</b>
                                    </div>

                                    <div>
                                        <span>Internet</span>
                                        <b className="expense-text">-₦12,000</b>
                                    </div>

                                    <div>
                                        <span>Client Payment</span>
                                        <b className="income-text">+₦85,000</b>
                                    </div>
                                </div>
                            </div>

                            <div className="feature-card">
                                <div className="feature-top">
                                    <span className="feature-number">02</span>
                                    <div className="feature-icon">◔</div>
                                </div>

                                <h3>Understand spending</h3>

                                <p>
                                    See where your money is going instead of looking
                                    at a long list of transactions with no context.
                                </p>

                                <div className="spending-bars">
                                    <div>
                                        <span>Food</span>
                                        <i style={{ width: "72%" }}></i>
                                    </div>

                                    <div>
                                        <span>Transport</span>
                                        <i style={{ width: "48%" }}></i>
                                    </div>

                                    <div>
                                        <span>Shopping</span>
                                        <i style={{ width: "32%" }}></i>
                                    </div>
                                </div>
                            </div>

                            <div className="feature-card">
                                <div className="feature-top">
                                    <span className="feature-number">03</span>
                                    <div className="feature-icon">↗</div>
                                </div>

                                <h3>See the bigger picture</h3>

                                <p>
                                    Compare your income, expenses and balance so you
                                    can understand your financial direction.
                                </p>

                                <div className="growth-display">
                                    <strong>₦150,000</strong>
                                    <span>Current balance</span>
                                    <small>↑ 12.4% this month</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* BUSINESS */}
                <section className="business-section" id="business">
                    <div className="landing-container business-grid">
                        <div className="business-content">
                            <span className="section-label">
                                FOR BUSINESSES
                            </span>

                            <h2>
                                Your business needs more
                                <br />
                                than a bank balance.
                            </h2>

                            <p>
                                Running a business means money is constantly coming
                                in and going out. FinTrack is designed to help
                                business owners understand that movement from one
                                place.
                            </p>

                            <div className="business-points">
                                <div>
                                    <span>01</span>
                                    <div>
                                        <strong>Monitor cash flow</strong>
                                        <p>
                                            Understand what is coming in and what is
                                            leaving your business.
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <span>02</span>
                                    <div>
                                        <strong>Track business expenses</strong>
                                        <p>
                                            Keep operating costs organized and visible.
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <span>03</span>
                                    <div>
                                        <strong>Understand performance</strong>
                                        <p>
                                            Turn financial activity into information that
                                            supports better decisions.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="business-dashboard">
                            <div className="business-card-header">
                                <div>
                                    <small>Business overview</small>
                                    <strong>This month</strong>
                                </div>

                                <span>•••</span>
                            </div>

                            <div className="business-stat-main">
                                <span>Net cash flow</span>
                                <strong>+₦425,000</strong>
                                <small>↑ 18.2% from last month</small>
                            </div>

                            <div className="business-stat-grid">
                                <div>
                                    <span>Revenue</span>
                                    <strong>₦850,000</strong>
                                </div>

                                <div>
                                    <span>Expenses</span>
                                    <strong>₦425,000</strong>
                                </div>
                            </div>

                            <div className="business-bars">
                                <span style={{ height: "42%" }}></span>
                                <span style={{ height: "58%" }}></span>
                                <span style={{ height: "48%" }}></span>
                                <span style={{ height: "72%" }}></span>
                                <span style={{ height: "62%" }}></span>
                                <span style={{ height: "84%" }}></span>
                                <span style={{ height: "92%" }}></span>
                            </div>
                        </div>
                    </div>
                </section>

                {/* BANKS */}
                <section className="bank-section" id="banks">
                    <div className="landing-container bank-grid">
                        <div className="bank-visual">
                            <div className="bank-card">
                                <div className="bank-card-header">
                                    <span>Connected accounts</span>
                                    <span className="connected-status">
                                        ● Connected
                                    </span>
                                </div>

                                <div className="bank-total">
                                    <small>Total across accounts</small>
                                    <strong>₦1,284,500.00</strong>
                                </div>

                                <div className="bank-account">
                                    <div className="bank-logo">GT</div>

                                    <div>
                                        <strong>GTBank</strong>
                                        <small>•••• 4821</small>
                                    </div>

                                    <b>₦624,500</b>
                                </div>

                                <div className="bank-account">
                                    <div className="bank-logo">OP</div>

                                    <div>
                                        <strong>OPay</strong>
                                        <small>•••• 9174</small>
                                    </div>

                                    <b>₦410,000</b>
                                </div>

                                <div className="bank-account">
                                    <div className="bank-logo">Z</div>

                                    <div>
                                        <strong>Zenith Bank</strong>
                                        <small>•••• 1203</small>
                                    </div>

                                    <b>₦250,000</b>
                                </div>

                                <button className="connect-bank-button">
                                    + Connect another account
                                </button>
                            </div>
                        </div>

                        <div className="bank-content">
                            <span className="section-label">
                                CONNECT YOUR FINANCES
                            </span>

                            <h2>
                                Multiple accounts.
                                <br />
                                <span>One financial picture.</span>
                            </h2>

                            <p>
                                Instead of checking different banking apps to
                                understand your money, FinTrack is designed to bring
                                supported accounts together into one financial view.
                            </p>

                            <div className="bank-features">
                                <div>
                                    <span className="check">✓</span>

                                    <div>
                                        <strong>Multiple accounts</strong>
                                        <small>
                                            Keep your connected financial accounts in one
                                            place.
                                        </small>
                                    </div>
                                </div>

                                <div>
                                    <span className="check">✓</span>

                                    <div>
                                        <strong>Automatic tracking</strong>
                                        <small>
                                            Reduce the need to manually record every
                                            transaction.
                                        </small>
                                    </div>
                                </div>

                                <div>
                                    <span className="check">✓</span>

                                    <div>
                                        <strong>Combined financial view</strong>
                                        <small>
                                            Understand your overall financial position
                                            faster.
                                        </small>
                                    </div>
                                </div>
                            </div>

                            <Link to="/plans?plan=free" className="primary-button">
                                Create your account
                                <span>→</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* PRICING PREVIEW */}
                <section className="pricing-section pricing-preview-section" id="pricing" aria-labelledby="pricing-preview-title">
                    <div className="landing-container">
                        <div className="section-heading centered pricing-heading">
                            <span className="section-label">SIMPLE, TRANSPARENT PRICING</span>
                            <h2 id="pricing-preview-title">Choose the plan that works for you.</h2>
                            <p>Start free, unlock deeper financial insights with Plus, or get the full power of FinTrack Pro.</p>
                        </div>
                        <div className="pricing-grid pricing-preview-grid">
                            {subscriptionPlans.map(plan => (
                                <article className={`pricing-card pricing-preview-card${plan.id === "plus" ? " pricing-card-popular" : ""}`} key={plan.id}>
                                    {plan.id === "plus" && <span className="pricing-popular-label">Popular</span>}
                                    <div className="pricing-card-heading"><h3>{plan.name}</h3></div>
                                    <div className="pricing-price"><strong>{"\u20A6"}{plan.prices.monthly}</strong><span>/month</span></div>
                                    <ul className="pricing-features">
                                        {plan.previewFeatures.map(feature => <li key={feature}>{feature}</li>)}
                                    </ul>
                                    <Link to={`/plans?plan=${plan.id}`} className={`pricing-button ${plan.id === "plus" ? "primary-button" : "secondary-button"}`}>
                                        {plan.id === "free" ? "Get Started Free" : `Explore ${plan.name}`}
                                    </Link>
                                </article>
                            ))}
                        </div>
                        <PaymentTrustMessage />
                        <div className="pricing-preview-footer">
                            <Link to="/plans" className="secondary-button">Compare All Plans</Link>
                            <p>Plan limits describe intended features. Some syncing and AI capabilities are still in development.</p>
                        </div>
                    </div>
                </section>

                {/* HOW IT WORKS */}
                <section className="steps-section" id="how-it-works">
                    <div className="landing-container">
                        <div className="section-heading centered">
                            <span className="section-label">
                                HOW FINTRACK WORKS
                            </span>

                            <h2>
                                From scattered numbers
                                <br />
                                to <span>financial clarity.</span>
                            </h2>
                        </div>

                        <div className="steps">
                            <div className="step">
                                <div className="step-number">01</div>
                                <h3>Create your account</h3>
                                <p>
                                    Set up your FinTrack account and create your
                                    financial workspace.
                                </p>
                            </div>

                            <div className="step">
                                <div className="step-number">02</div>
                                <h3>Add your financial activity</h3>
                                <p>
                                    Record transactions manually or connect supported
                                    accounts as the platform evolves.
                                </p>
                            </div>

                            <div className="step">
                                <div className="step-number">03</div>
                                <h3>See what is happening</h3>
                                <p>
                                    View balances, transactions, income, expenses and
                                    spending patterns from one dashboard.
                                </p>
                            </div>

                            <div className="step">
                                <div className="step-number">04</div>
                                <h3>Make informed decisions</h3>
                                <p>
                                    Use your financial information to understand your
                                    money and make better decisions.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* AI */}
                <section className="ai-section">
                    <div className="landing-container ai-box">
                        <div className="ai-content">
                            <div className="ai-badge">
                                <span>✦</span>
                                FINTRACK INTELLIGENCE
                            </div>

                            <h2>
                                Don't just collect
                                <br />
                                numbers. <span>Understand them.</span>
                            </h2>

                            <p>
                                FinTrack is designed to eventually turn your
                                financial data into useful answers — helping you
                                identify spending patterns, understand changes and
                                interact with your finances naturally.
                            </p>

                            <div className="ai-points">
                                <div>
                                    <span>01</span>
                                    Spending pattern analysis
                                </div>

                                <div>
                                    <span>02</span>
                                    Financial insights
                                </div>

                                <div>
                                    <span>03</span>
                                    Natural-language interaction
                                </div>
                            </div>
                        </div>

                        <div className="ai-terminal">
                            <div className="terminal-header">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>

                            <div className="terminal-content">
                                <small>FINTRACK / INSIGHTS</small>

                                <p className="terminal-question">
                                    "Where did most of my money go this month?"
                                </p>

                                <div className="terminal-answer">
                                    <span>✦</span>

                                    <p>
                                        Your largest spending category this month was
                                        <strong> Food & Dining</strong>, accounting for
                                        approximately 31% of your recorded expenses.
                                    </p>
                                </div>

                                <div className="terminal-stat">
                                    <span>Monthly spending</span>
                                    <strong>₦50,000</strong>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECURITY */}
                <section className="security-section">
                    <div className="landing-container security-grid">
                        <div>
                            <span className="section-label">
                                BUILT WITH TRUST IN MIND
                            </span>

                            <h2>
                                Your financial data
                                <br />
                                deserves <span>care.</span>
                            </h2>

                            <p>
                                FinTrack is being built with privacy, security and
                                responsible financial-data handling at the center
                                of the product.
                            </p>
                        </div>

                        <div className="security-cards">
                            <div className="security-card">
                                <div className="security-icon">◈</div>

                                <h3>Private by design</h3>

                                <p>
                                    Your financial information is tied to your account
                                    and designed to remain under your control.
                                </p>
                            </div>

                            <div className="security-card">
                                <div className="security-icon">⌁</div>

                                <h3>Protected connections</h3>

                                <p>
                                    Financial connectivity is designed around secure
                                    infrastructure and authorized access.
                                </p>
                            </div>

                            <div className="security-card">
                                <div className="security-icon">✓</div>

                                <h3>Clear control</h3>

                                <p>
                                    You should understand what information you connect
                                    and how it is being used.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section className="cta-section">
                    <div className="cta-orb"></div>

                    <div className="landing-container cta-content">
                        <span className="section-label">
                            YOUR MONEY. YOUR CONTROL.
                        </span>

                        <h2>
                            See your finances
                            <br />
                            with <span>clarity.</span>
                        </h2>

                        <p>
                            Start building a clearer picture of your money with
                            FinTrack.
                        </p>

                        <div className="cta-buttons">
                            <Link to="/plans?plan=free" className="primary-button large">
                                Get Started Free
                                <span>→</span>
                            </Link>

                            <Link to="/auth?mode=login" className="secondary-button">
                                Already have an account?
                            </Link>
                        </div>
                    </div>
                </section>
            </main>

            {/* FOOTER */}
            <footer className="landing-footer">
                <div className="landing-container footer-grid">
                    <div className="footer-brand">
                        <a href="#" className="brand">
                            <BrandLogo variant="icon" className="landing-footer-mark" alt="" />

                            <span>
                                Fin<span>Track</span>
                            </span>
                        </a>

                        <p>
                            A clearer way to understand, track and manage your
                            money.
                        </p>
                    </div>

                    <div className="footer-column">
                        <strong>Product</strong>
                        <a href="#features">Features</a>
                        <a href="#business">For Business</a>
                        <a href="#banks">Bank Linking</a>
                        <a href="#how-it-works">How It Works</a>
                        <Link to="/plans">Pricing</Link>
                    </div>

                    <div className="footer-column">
                        <strong>Account</strong>
                        <Link to="/auth?mode=login">Log in</Link>
                        <Link to="/plans?plan=free">Create account</Link>
                    </div>

                    <div className="footer-column">
                        <strong>FinTrack</strong>
                        <a href="#">About</a>
                        <a href="#">Contact</a>
                        <a href="#">Privacy</a>
                        <a href="#">Terms</a>
                    </div>
                </div>

                <div className="landing-container footer-bottom">
                    <span>© 2026 FinTrack. All rights reserved.</span>
                    <span>Built for better financial clarity.</span>
                </div>
            </footer>
        </div >
    );
};

export default LandingPage;
