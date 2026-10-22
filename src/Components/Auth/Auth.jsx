
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { IoEye, IoEyeOff } from "react-icons/io5";
import { Oval } from "react-loader-spinner";
import "./Auth.css";
import { apiUrl } from "../../utils/api";
import { getAnalyticsContext, trackSiteEvent } from "../../utils/siteAnalytics";
import BrandLogo from "../Brand/BrandLogo";

const getPasswordChecks = (password) => [
    {
        label: "At least 8 characters",
        passed: password.length >= 8,
    },
    {
        label: "One special character (! @ # $ %)",
        passed: /[^A-Za-z0-9]/.test(password),
    },
];

const getPasswordStrength = (password) => {
    const checks = getPasswordChecks(password);
    const score = checks.filter((check) => check.passed).length;

    let label = "Too short";

    if (password.length > 0) {
        if (score <= 1) label = "Weak";
        else if (score === 2 || score === 3) label = "Fair";
        else if (score === 4) label = "Good";
        else label = "Strong";
    }

    return { checks, score, label };
};

const PasswordStrengthGuide = ({ password }) => {
    const { checks, score, label } = getPasswordStrength(password);

    return (
        <div className="password-strength-guide">
            <div className="password-strength-top">
                <span className="password-strength-title">
                    Password strength
                </span>

                <span
                    className={`password-strength-label strength-level-${score}`}
                    aria-live="polite"
                >
                    {password ? label : "Not entered"}
                </span>
            </div>

            <div
                className="password-strength-bars"
                role="progressbar"
                aria-label="Password strength"
                aria-valuemin={0}
                    aria-valuemax={2}
                aria-valuenow={score}
            >
                {checks.map((check, index) => (
                    <span
                        key={check.label}
                        className={
                            password && index < score
                                ? `strength-bar filled strength-level-${score}`
                                : "strength-bar"
                        }
                    />
                ))}
            </div>

            <p className="password-checklist-heading">Password requirements:</p>

            <ul className="password-checklist">
                {checks.map((check) => (
                    <li
                        key={check.label}
                        className={check.passed ? "requirement-passed" : ""}
                    >
                        <span
                            className="password-check-icon"
                            aria-hidden="true"
                        >
                            {check.passed ? "✓" : "○"}
                        </span>
                        <span>{check.label}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
};

const PasswordMatchFeedback = ({ password, confirmation }) => {
    if (!confirmation) return null;

    const matches = password === confirmation;

    return (
        <p
            className={`recovery-match ${matches ? "match" : ""}`}
            aria-live="polite"
        >
            {matches
                ? "✓ Passwords match"
                : "Passwords don't match yet"}
        </p>
    );
};

const Auth = ({ onLogin }) => {
    const [searchParams] = useSearchParams();

    const [isLogin, setIsLogin] = useState(
        () => searchParams.get("mode") !== "signup"
    );

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [authView, setAuthView] = useState("auth");
    const [resetCode, setResetCode] = useState("");
    const [resetToken, setResetToken] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmNewPassword, setConfirmNewPassword] = useState("");
    const codeInputRefs = useRef([]);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
    });

    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const isRecovery = authView !== "auth";

    const getPostAuthDestination = () => {
        if (isLogin) return "/dashboard";

        const selectedPlan = searchParams.get("plan");
        const billingInterval = searchParams.get("billing");

        if (
            ["plus", "pro"].includes(selectedPlan) &&
            ["monthly", "yearly"].includes(billingInterval)
        ) {
            return `/payment/checkout?plan=${selectedPlan}&billing=${billingInterval}`;
        }

        return "/dashboard";
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
        setError("");
    };

    // EXISTING LOGIN AND SIGNUP FLOW
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.email || !formData.password) {
            setError("Please fill in all required fields.");
            return;
        }

        if (!isLogin && !formData.name.trim()) {
            setError("Please enter your full name.");
            return;
        }

        if (formData.password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }

        if (!isLogin) {
            const unmetRequirement = getPasswordChecks(formData.password).find(
                (check) => !check.passed
            );

            if (unmetRequirement) {
                setError(
                    `Please improve your password: ${unmetRequirement.label}.`
                );
                return;
            }
        }

        if (!isLogin && formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            if (!isLogin) {
                trackSiteEvent("signup_started", "/auth");
                const response = await fetch(apiUrl("auth/signup"), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name: formData.name.trim(),
                        email: formData.email,
                        password: formData.password,
                        ...getAnalyticsContext(),
                    }),
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to create account.");
                }

                if (!data.token || !data.user) {
                    throw new Error(
                        "Your account was created, but a sign-in session was not returned. Please log in to continue."
                    );
                }

                localStorage.setItem("token", data.token);
                localStorage.setItem("user", JSON.stringify(data.user));

                const destination = getPostAuthDestination();

                setSuccessMessage(
                    destination.startsWith("/payment/checkout")
                        ? "Account created. Connecting you to secure Paystack checkout."
                        : "Account created. Your Free dashboard is ready."
                );

                setSuccess(true);
                onLogin(data.user, destination);
                return;
            }

            const response = await fetch(apiUrl("auth/login"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email,
                    password: formData.password,
                    ...getAnalyticsContext(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Login failed.");
            }

            if (!data.token || !data.user) {
                throw new Error(
                    "Sign-in succeeded without a session token. Please try again."
                );
            }

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            setSuccessMessage("Login successful");
            setSuccess(true);

            setTimeout(() => {
                onLogin(data.user, getPostAuthDestination());
            }, 3000);
        } catch (err) {
            console.error("Authentication error:", err);
            setError(err.message);
            setLoading(false);
        }
    };

    // STEP 1: REQUEST A RESET CODE
    const handleForgotPassword = async (e) => {
        if (e) e.preventDefault();

        setError("");
        setSuccess(false);

        const email = formData.email.trim();

        if (!email) {
            setError("Please enter your email address.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(apiUrl("auth/forgot-password"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to request a reset code."
                );
            }

            setFormData((prev) => ({ ...prev, email }));
            setResetCode("");
            setResetToken("");
            setAuthView("verify");
            setError("");
        } catch (err) {
            setError(err.message || "Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // HANDLE INDIVIDUAL CODE BOXES
    const handleCodeChange = (index, value) => {
        const digits = value.replace(/\D/g, "");
        const nextCode = resetCode.split("");

        if (digits.length > 1) {
            const pastedDigits = digits.slice(0, 6).split("");
            const updatedCode = Array.from(
                { length: 6 },
                (_, i) => pastedDigits[i] || ""
            );

            setResetCode(updatedCode.join(""));
            setError("");

            const nextFocus = Math.min(pastedDigits.length, 5);
            codeInputRefs.current[nextFocus]?.focus();
            return;
        }

        nextCode[index] = digits;
        const updatedCode = Array.from(
            { length: 6 },
            (_, i) => nextCode[i] || ""
        );

        setResetCode(updatedCode.join(""));
        setError("");

        if (digits && index < 5) {
            codeInputRefs.current[index + 1]?.focus();
        }
    };

    const handleCodeKeyDown = (index, e) => {
        if (e.key === "Backspace" && !resetCode[index] && index > 0) {
            codeInputRefs.current[index - 1]?.focus();
        }

        if (e.key === "ArrowLeft" && index > 0) {
            codeInputRefs.current[index - 1]?.focus();
        }

        if (e.key === "ArrowRight" && index < 5) {
            codeInputRefs.current[index + 1]?.focus();
        }
    };

    const handleCodePaste = (e) => {
        e.preventDefault();

        const pastedCode = e.clipboardData
            .getData("text")
            .replace(/\D/g, "")
            .slice(0, 6);

        const updatedCode = Array.from(
            { length: 6 },
            (_, index) => pastedCode[index] || ""
        );

        setResetCode(updatedCode.join(""));
        setError("");

        const focusIndex = Math.min(pastedCode.length, 5);
        codeInputRefs.current[focusIndex]?.focus();
    };

    // STEP 2: VERIFY THE CODE
    const handleVerifyResetCode = async (e) => {
        e.preventDefault();
        setError("");

        if (!/^\d{6}$/.test(resetCode.trim())) {
            setError("Please enter the complete six-digit verification code.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(apiUrl("auth/verify-reset-code"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email.trim(),
                    code: resetCode.trim(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Invalid or expired reset code."
                );
            }

            if (!data.resetToken) {
                throw new Error(
                    "A reset token was not returned. Please try again."
                );
            }

            setResetToken(data.resetToken);
            setNewPassword("");
            setConfirmNewPassword("");
            setAuthView("reset");
            setError("");
        } catch (err) {
            setError(
                err.message || "Code verification failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // STEP 3: SAVE THE NEW PASSWORD
    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError("");

        if (newPassword.length < 8) {
            setError("Your new password must be at least 8 characters.");
            return;
        }

        const unmetRequirement = getPasswordChecks(newPassword).find(
            (check) => !check.passed
        );

        if (unmetRequirement) {
            setError(
                `Please improve your password: ${unmetRequirement.label}.`
            );
            return;
        }

        if (newPassword !== confirmNewPassword) {
            setError("Your passwords do not match.");
            return;
        }

        if (!resetToken) {
            setError("Your reset session has expired. Please request a new code.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(apiUrl("auth/reset-password"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formData.email.trim(),
                    resetToken,
                    newPassword,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to reset your password."
                );
            }

            setAuthView("auth");
            setIsLogin(true);

            setFormData((prev) => ({
                ...prev,
                password: "",
                confirmPassword: "",
            }));

            setResetCode("");
            setResetToken("");
            setNewPassword("");
            setConfirmNewPassword("");
            setShowPassword(false);
            setShowConfirmPassword(false);
            setError("");

            setSuccessMessage("Password reset successfully. You can now sign in.");
            setSuccess(true);

            setTimeout(() => setSuccess(false), 2500);
        } catch (err) {
            setError(err.message || "Password reset failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const returnToLogin = () => {
        setAuthView("auth");
        setIsLogin(true);
        setError("");
        setSuccess(false);
        setLoading(false);
        setResetCode("");
        setResetToken("");
        setNewPassword("");
        setConfirmNewPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
    };

    const switchMode = () => {
        setIsLogin(!isLogin);
        setAuthView("auth");
        setError("");
        setSuccess(false);
        setSuccessMessage("");
        setLoading(false);

        setFormData({
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
        });

        setResetCode("");
        setResetToken("");
        setNewPassword("");
        setConfirmNewPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
    };

    const recoveryHeading = {
        forgot: {
            eyebrow: "ACCOUNT RECOVERY",
            title: "Forgot password?",
            description:
                "It happens. Enter your email and we'll help you get back into your account.",
        },
        verify: {
            eyebrow: "VERIFY YOUR EMAIL",
            title: "Check your inbox",
            description:
                "Enter the six-digit security code sent to your email address.",
        },
        reset: {
            eyebrow: "ALMOST THERE",
            title: "Create a new password",
            description:
                "Choose a strong password to secure your FinTrack account.",
        },
    };

    return (
        <main className={`auth-page ${isRecovery ? "auth-page-recovery" : ""}`}>
            {success && (
                <>
                    <div className="auth-success-overlay" />

                    <div className="auth-success-popup" role="status">
                        <div className="success-loading">
                            <Oval
                                visible
                                height="32"
                                width="32"
                                color="#70D6A0"
                                ariaLabel="dashboard-loading"
                                wrapperStyle={{}}
                                wrapperClass=""
                                strokeWidth="5"
                                secondaryColor="#26382f"
                            />
                        </div>

                        <div className="success-message">
                            <strong>{successMessage}</strong>
                            <p>
                                {successMessage.startsWith("Password reset")
                                    ? "You can now sign in with your new password."
                                    : "Taking you to the next step..."}
                            </p>
                        </div>
                    </div>
                </>
            )}

            <div className="auth-glow" />

            <section
                className={`auth-container ${
                    isRecovery ? "auth-container-recovery" : ""
                }`}
            >
                {!isRecovery && (
                    <div className="auth-brand-section">
                        <div className="auth-brand">
                            <BrandLogo className="auth-full-logo" />
                        </div>

                        <div className="brand-content">
                            <span className="brand-eyebrow">
                                YOUR MONEY. YOUR CONTROL.
                            </span>

                            <h1>
                                Take control of
                                <span> your finances.</span>
                            </h1>

                            <p>
                                Track your income, manage expenses and understand
                                where your money goes — all in one place.
                            </p>
                        </div>

                        <div className="brand-stats">
                            <div>
                                <strong>100%</strong>
                                <span>Financial clarity</span>
                            </div>
                            <div>
                                <strong>24/7</strong>
                                <span>Access anywhere</span>
                            </div>
                            <div>
                                <strong>∞</strong>
                                <span>Possibilities</span>
                            </div>
                        </div>
                    </div>
                )}

                <div className="auth-card">
                    {isRecovery ? (
                        <button
                            type="button"
                            className="recovery-back"
                            onClick={
                                authView === "forgot"
                                    ? returnToLogin
                                    : () => {
                                          setError("");
                                          if (authView === "reset") {
                                              setAuthView("verify");
                                          } else {
                                              setAuthView("forgot");
                                          }
                                      }
                            }
                        >
                            <span aria-hidden="true">←</span>
                            {authView === "forgot"
                                ? "Back to sign in"
                                : authView === "verify"
                                  ? "Back to email"
                                  : "Back to verification"}
                        </button>
                    ) : (
                        <Link to="/" className="back-home">
                            ← Back to home
                        </Link>
                    )}

                    {isRecovery ? (
                        <>
                            <div className="recovery-brand">
                                <BrandLogo className="auth-recovery-logo" />
                            </div>

                            <div
                                className="recovery-progress"
                                aria-label={`Step ${
                                    authView === "forgot"
                                        ? 1
                                        : authView === "verify"
                                          ? 2
                                          : 3
                                } of 3`}
                            >
                                {["forgot", "verify", "reset"].map(
                                    (step, index) => {
                                        const currentStep =
                                            authView === "forgot"
                                                ? 0
                                                : authView === "verify"
                                                  ? 1
                                                  : 2;

                                        return (
                                            <span
                                                key={step}
                                                className={
                                                    index <= currentStep
                                                        ? "recovery-progress-step active"
                                                        : "recovery-progress-step"
                                                }
                                            />
                                        );
                                    }
                                )}
                            </div>

                            <div className="auth-heading recovery-heading">
                                <span className="recovery-eyebrow">
                                    {recoveryHeading[authView].eyebrow}
                                </span>
                                <h2>{recoveryHeading[authView].title}</h2>
                                <p>{recoveryHeading[authView].description}</p>
                            </div>
                        </>
                    ) : (
                        <div className="auth-heading">
                            <div className="mobile-brand">
                                <BrandLogo className="auth-mobile-logo" />
                            </div>

                            <h2>
                                {isLogin
                                    ? "Welcome back"
                                    : "Create your account"}
                            </h2>
                            <p>
                                {isLogin
                                    ? "Sign in to continue managing your finances."
                                    : "Start taking control of your money today."}
                            </p>
                        </div>
                    )}

                    {/* LOGIN AND SIGNUP */}
                    {authView === "auth" && (
                        <>
                            <button className="google-btn" type="button">
                                <FcGoogle />
                                Continue with Google
                            </button>

                            <div className="divider">
                                <span>or continue with email</span>
                            </div>

                            <form
                                onSubmit={handleSubmit}
                                className={!isLogin ? "auth-signup-form" : undefined}
                            >
                                {!isLogin && (
                                    <div className="auth-input-group">
                                        <label>Full name</label>
                                        <div className="input-wrapper">
                                            <span className="input-icon">◎</span>
                                            <input
                                                type="text"
                                                name="name"
                                                placeholder="John Doe"
                                                value={formData.name}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="auth-input-group">
                                    <label>Email address</label>
                                    <div className="input-wrapper">
                                        <span className="input-icon">@</span>
                                        <input
                                            type="email"
                                            name="email"
                                            placeholder="you@example.com"
                                            value={formData.email}
                                            onChange={handleChange}
                                            autoComplete="email"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="auth-input-group">
                                    <div className="password-label">
                                        <label>Password</label>
                                        {isLogin && (
                                            <button
                                                type="button"
                                                className="forgot-password"
                                                onClick={() => {
                                                    setError("");
                                                    setSuccess(false);
                                                    setAuthView("forgot");
                                                }}
                                            >
                                                Forgot password?
                                            </button>
                                        )}
                                    </div>

                                    <div className="input-wrapper">
                                        <span className="input-icon">••</span>
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            name="password"
                                            placeholder="Enter your password"
                                            value={formData.password}
                                            onChange={handleChange}
                                            autoComplete={
                                                isLogin
                                                    ? "current-password"
                                                    : "new-password"
                                            }
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="password-toggle"
                                            onClick={() =>
                                                setShowPassword(!showPassword)
                                            }
                                            aria-label={
                                                showPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                        >
                                            {showPassword ? (
                                                <IoEyeOff size={15} />
                                            ) : (
                                                <IoEye size={15} />
                                            )}
                                        </button>
                                    </div>

                                    {/* Only shown during signup, never during login. */}
                                    {!isLogin && (
                                        <PasswordStrengthGuide
                                            password={formData.password}
                                        />
                                    )}
                                </div>

                                {!isLogin && (
                                    <div className="auth-input-group">
                                        <label>Confirm password</label>
                                        <div className="input-wrapper">
                                            <span className="input-icon">••</span>
                                            <input
                                                type={
                                                    showConfirmPassword
                                                        ? "text"
                                                        : "password"
                                                }
                                                name="confirmPassword"
                                                placeholder="Re-enter your password"
                                                value={formData.confirmPassword}
                                                onChange={handleChange}
                                                autoComplete="new-password"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="password-toggle"
                                                onClick={() =>
                                                    setShowConfirmPassword(
                                                        !showConfirmPassword
                                                    )
                                                }
                                                aria-label={
                                                    showConfirmPassword
                                                        ? "Hide confirm password"
                                                        : "Show confirm password"
                                                }
                                            >
                                                {showConfirmPassword ? (
                                                    <IoEyeOff size={15} />
                                                ) : (
                                                    <IoEye size={15} />
                                                )}
                                            </button>
                                        </div>

                                        <PasswordMatchFeedback
                                            password={formData.password}
                                            confirmation={formData.confirmPassword}
                                        />
                                    </div>
                                )}

                                {error && (
                                    <p className="auth-error" role="alert">
                                        {error}
                                    </p>
                                )}

                                {!isLogin && (
                                    <label className="terms">
                                        <input type="checkbox" required />
                                        <span>
                                            I agree to <a href="#">Terms</a> and{" "}
                                            <a href="#">Privacy Policy</a>.
                                        </span>
                                    </label>
                                )}

                                <button
                                    className="auth-submit"
                                    type="submit"
                                    disabled={loading}
                                >
                                    {loading
                                        ? "Please wait..."
                                        : isLogin
                                          ? "Sign in"
                                          : "Create account"}
                                    <span>→</span>
                                </button>
                            </form>

                            <div className="auth-switch">
                                <span>
                                    {isLogin
                                        ? "Don't have an account?"
                                        : "Already have an account?"}
                                </span>
                                <button type="button" onClick={switchMode}>
                                    {isLogin ? "Create one" : "Sign in"}
                                </button>
                            </div>
                        </>
                    )}

                    {/* STEP 1: REQUEST CODE */}
                    {authView === "forgot" && (
                        <form onSubmit={handleForgotPassword}>
                            <div className="auth-input-group">
                                <label htmlFor="recovery-email">
                                    Email address
                                </label>
                                <div className="input-wrapper recovery-input-wrapper">
                                    <span className="input-icon">@</span>
                                    <input
                                        id="recovery-email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={formData.email}
                                        onChange={(e) => {
                                            setFormData((prev) => ({
                                                ...prev,
                                                email: e.target.value,
                                            }));
                                            setError("");
                                        }}
                                        autoComplete="email"
                                        required
                                    />
                                </div>
                            </div>

                            {error && (
                                <p className="auth-error" role="alert">
                                    {error}
                                </p>
                            )}

                            <button
                                className="auth-submit recovery-submit"
                                type="submit"
                                disabled={loading}
                            >
                                {loading ? "Sending code..." : "Send recovery code"}
                                {!loading && <span>→</span>}
                            </button>

                            <p className="recovery-privacy">
                                <span>◇</span>
                                We'll guide you through securely resetting your
                                password.
                            </p>
                        </form>
                    )}

                    {/* STEP 2: VERIFY CODE */}
                    {authView === "verify" && (
                        <form onSubmit={handleVerifyResetCode}>
                            <div className="recovery-email-chip">
                                <span className="recovery-email-icon">@</span>
                                <span>{formData.email}</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAuthView("forgot");
                                        setResetCode("");
                                        setError("");
                                    }}
                                    aria-label="Change email address"
                                >
                                    Edit
                                </button>
                            </div>

                            <label className="recovery-code-label">
                                6-digit verification code
                            </label>

                            <div
                                className="recovery-code-grid"
                                onPaste={handleCodePaste}
                            >
                                {Array.from({ length: 6 }, (_, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => {
                                            codeInputRefs.current[index] = el;
                                        }}
                                        className="recovery-code-cell"
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete={
                                            index === 0 ? "one-time-code" : "off"
                                        }
                                        aria-label={`Verification digit ${index + 1}`}
                                        value={resetCode[index] || ""}
                                        maxLength={1}
                                        onChange={(e) =>
                                            handleCodeChange(
                                                index,
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={(e) =>
                                            handleCodeKeyDown(index, e)
                                        }
                                        onFocus={(e) => e.target.select()}
                                    />
                                ))}
                            </div>

                            <p className="recovery-helper">
                                Your code expires after{" "}
                                <strong>10 minutes</strong>. Check your inbox and
                                spam folder if you can't find it.
                            </p>

                            {error && (
                                <p className="auth-error" role="alert">
                                    {error}
                                </p>
                            )}

                            <button
                                className="auth-submit recovery-submit"
                                type="submit"
                                disabled={loading}
                            >
                                {loading ? "Verifying code..." : "Verify code"}
                                {!loading && <span>→</span>}
                            </button>

                            <div className="recovery-resend">
                                <span>Didn't receive the email?</span>
                                <button
                                    type="button"
                                    onClick={handleForgotPassword}
                                    disabled={loading}
                                >
                                    {loading ? "Please wait..." : "Resend code"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* STEP 3: RESET PASSWORD */}
                    {authView === "reset" && (
                        <form onSubmit={handleResetPassword}>
                            <div className="auth-input-group">
                                <label htmlFor="new-password">
                                    New password
                                </label>
                                <div className="input-wrapper recovery-input-wrapper">
                                    <span className="input-icon">••</span>
                                    <input
                                        id="new-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter a new password"
                                        value={newPassword}
                                        onChange={(e) => {
                                            setNewPassword(e.target.value);
                                            setError("");
                                        }}
                                        autoComplete="new-password"
                                        minLength={8}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showPassword ? (
                                            <IoEyeOff size={15} />
                                        ) : (
                                            <IoEye size={15} />
                                        )}
                                    </button>
                                </div>

                                <PasswordStrengthGuide password={newPassword} />
                            </div>

                            <div className="auth-input-group recovery-confirm-group">
                                <label htmlFor="confirm-new-password">
                                    Confirm new password
                                </label>
                                <div className="input-wrapper recovery-input-wrapper">
                                    <span className="input-icon">••</span>
                                    <input
                                        id="confirm-new-password"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        placeholder="Enter it again"
                                        value={confirmNewPassword}
                                        onChange={(e) => {
                                            setConfirmNewPassword(e.target.value);
                                            setError("");
                                        }}
                                        autoComplete="new-password"
                                        minLength={8}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                !showConfirmPassword
                                            )
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirm password"
                                                : "Show confirm password"
                                        }
                                    >
                                        {showConfirmPassword ? (
                                            <IoEyeOff size={15} />
                                        ) : (
                                            <IoEye size={15} />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <PasswordMatchFeedback
                                password={newPassword}
                                confirmation={confirmNewPassword}
                            />

                            {error && (
                                <p className="auth-error" role="alert">
                                    {error}
                                </p>
                            )}

                            <button
                                className="auth-submit recovery-submit"
                                type="submit"
                                disabled={loading}
                            >
                                {loading ? "Updating password..." : "Save new password"}
                                {!loading && <span>→</span>}
                            </button>

                            <p className="recovery-privacy">
                                <span>◇</span>
                                Your new password will replace the old one.
                            </p>
                        </form>
                    )}

                    {!isRecovery && (
                        <p className="security-note">
                            <span>●</span>
                            Your financial data is protected and secure.
                        </p>
                    )}
                </div>
            </section>
        </main>
    );
};

export default Auth;
