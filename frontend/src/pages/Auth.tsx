import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { authApi } from "../api";
import { useAuth } from "../context/AuthContext";
import { ErrorBox, Field, useToast } from "../components/ui";
export function AuthPage({
  mode,
}: {
  mode: "login" | "register" | "forgot" | "reset";
}) {
  const { user, login, error: sessionError } = useAuth();
  const navigate = useNavigate(),
    location = useLocation(),
    toast = useToast();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const lock = useRef(false);
  const recovery = location.state as {
    email?: string;
    question?: string;
  } | null;
  const [email, setEmail] = useState(recovery?.email ?? ""),
    [question, setQuestion] = useState(recovery?.question ?? "");
  if (user && (mode === "login" || mode === "register"))
    return <Navigate to="/portal" replace />;
  const title = {
    login: "Welcome back.",
    register: "Create your Patient account.",
    forgot: "Forgot your password?",
    reset: "Set a new password.",
  }[mode];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    if (
      mode === "register" &&
      (!values.fullName.trim() ||
        !values.securityQuestion.trim() ||
        !values.securityAnswer.trim() ||
        !values.password.trim())
    ) {
      setError("Please complete all fields with non-blank values.");
      return;
    }
    if (
      (mode === "register" || (mode === "reset" && question)) &&
      values.confirmPassword !== (values.password ?? values.newPassword)
    ) {
      setError("The passwords do not match.");
      return;
    }
    if (
      mode === "reset" &&
      question &&
      (!values.securityAnswer?.trim() || !values.newPassword?.trim())
    ) {
      setError("Enter your security answer and a non-blank password.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "login") {
        await login(values.email.trim(), values.password);
        navigate("/portal", { replace: true });
      }
      if (mode === "register") {
        await authApi.register({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phoneNumber: values.phoneNumber,
          password: values.password,
          securityQuestion: values.securityQuestion.trim(),
          securityAnswer: values.securityAnswer,
        });
        toast("Your Patient account has been created. Please log in.");
        navigate("/login");
      }
      if (mode === "forgot" || (mode === "reset" && !question)) {
        const result = await authApi.forgot(email.trim());
        if (result.securityQuestion) {
          if (mode === "reset") setQuestion(result.securityQuestion);
          else
            navigate("/reset-password", {
              state: { email: email.trim(), question: result.securityQuestion },
            });
        } else setNotice(result.message);
      } else if (mode === "reset") {
        const result = await authApi.reset(
          email.trim(),
          values.securityAnswer,
          values.newPassword,
        );
        toast(result.message);
        navigate("/login", { replace: true });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="auth-wrap container">
      <aside className="auth-aside">
        <p className="eyebrow">Your BHCare account</p>
        <h2>
          One place for
          <br />
          your next visit.
        </h2>
        <p>
          Book an appointment, follow its status, and keep your health center
          reminders close at hand.
        </p>
        <div className="auth-assurance">
          <ShieldCheck size={24} />
          <p>Your account gives you access to your own appointment records.</p>
        </div>
        <Link to="/">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </aside>
      <section className="auth-card">
        <h1>{title}</h1>
        <p className="muted">
          {mode === "login"
            ? "Sign in with your registered email and password."
            : mode === "register"
              ? "All fields are required. Public registration creates a Patient account."
              : "Answer your registered security question to recover your account."}
        </p>
        {(mode === "forgot" || mode === "reset") && (
          <p className="notice">
            Security-question recovery is available only for local development
            testing. It is not a verified ownership method for production
            accounts.
          </p>
        )}
        <ErrorBox message={error || (mode === "login" ? sessionError : "")} />
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {mode === "register" && (
              <Field
                label="Full name"
                name="fullName"
                required
                maxLength={100}
                autoComplete="name"
              />
            )}
            <Field
              label="Email address"
              type="email"
              name="email"
              required
              maxLength={100}
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (mode === "reset") setQuestion("");
              }}
            />
            {mode === "register" && (
              <Field
                label="Phone number"
                name="phoneNumber"
                type="tel"
                required
                pattern="\+?[0-9]{7,14}"
                maxLength={15}
                autoComplete="tel"
                hint="7–14 digits, with an optional leading +."
              />
            )}
            {(mode === "login" || mode === "register") && (
              <Field
                label="Password"
                type="password"
                name="password"
                required
                minLength={mode === "register" ? 8 : 1}
                maxLength={128}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                hint={
                  mode === "register" ? "Use at least 8 characters." : undefined
                }
              />
            )}
            {mode === "register" && (
              <>
                <Field
                  label="Confirm password"
                  type="password"
                  name="confirmPassword"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <Field
                  label="Security question"
                  name="securityQuestion"
                  required
                  maxLength={200}
                  placeholder="Choose a question you can remember"
                />
                <Field
                  label="Security answer"
                  type="password"
                  name="securityAnswer"
                  required
                  maxLength={128}
                  autoComplete="off"
                  hint="Keep your answer private. Letter case and outer spaces are ignored."
                />
              </>
            )}
            {mode === "reset" && question && (
              <>
                <div className="question">
                  <small>Your security question</small>
                  <strong>{question}</strong>
                </div>
                <Field
                  label="Security answer"
                  type="password"
                  name="securityAnswer"
                  required
                  maxLength={128}
                  autoComplete="off"
                />
                <Field
                  label="New password"
                  type="password"
                  name="newPassword"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <Field
                  label="Confirm new password"
                  type="password"
                  name="confirmPassword"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </>
            )}
            <button className="button full" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Login"
                  : mode === "register"
                    ? "Create Patient account"
                    : mode === "forgot" || !question
                      ? "Continue"
                      : "Reset password"}
            </button>
          </fieldset>
        </form>
        <div className="auth-links">
          {mode === "login" ? (
            <>
              <Link to="/forgot-password">Forgot password?</Link>
              <span>
                New here? <Link to="/register">Register</Link>
              </span>
            </>
          ) : (
            <Link to="/login">Back to login</Link>
          )}
        </div>
      </section>
    </div>
  );
}
