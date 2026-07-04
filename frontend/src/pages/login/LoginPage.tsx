import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import "./login.css";
import logo from "@/shared/assets/logo.png";
import { Button, Field, Input } from "@/shared/ui";
import { useAuthStore, useLogin } from "@/entities/session";

export function LoginPage() {
  const token = useAuthStore((s) => s.token);
  const login = useLogin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  if (token) return <Navigate to="/" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    login.mutate({ username, password });
  };

  return (
    <div className="login">
      <div className="login__aside">
        <img className="login__logo" src={logo} alt="Arkand" />
        <div>
          <h1>CRM проектной компании холдинга Arkand</h1>
          <p>
            Проектирование, авторский надзор, договоры и финансы в одном окне.
            Единая экосистема холдинга — модуль «Проектная».
          </p>
        </div>
        <div className="foot">© {new Date().getFullYear()} Arkand · WeBrand</div>
      </div>

      <div className="login__main">
        <form className="login__form" onSubmit={submit}>
          <div className="login__mobile-logo">
            <img src={logo} alt="Arkand" />
          </div>
          <h2>Вход в систему</h2>
          <div className="sub">Введите логин и пароль</div>

          <div className="stack gap-16">
            <Field label="Логин">
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="например, chief"
                autoFocus
                autoComplete="username"
              />
            </Field>
            <Field label="Пароль">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </Field>
            <Button type="submit" size="lg" block loading={login.isPending}>
              Войти
            </Button>
          </div>

          <div className="login__hint">
            <b>Демо-доступы:</b>
            <br />
            Владелец — <b>dovud / dovud123</b>
            <br />
            Гл. архитектор — <b>chief / chief123</b>
            <br />
            Менеджер обхода — <b>survey1 / survey123</b>
            <br />
            Администратор — <b>admin / admin123</b>
          </div>
        </form>
      </div>
    </div>
  );
}
