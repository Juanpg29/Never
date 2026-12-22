"""Valoración de derivados y modelos de tasas. Verificados en tests contra valores publicados, paridad y QuantLib."""
from __future__ import annotations

import numpy as np
from scipy import integrate, optimize, stats

N, n = stats.norm.cdf, stats.norm.pdf


def black_scholes(S, K, T, r, q, sigma, call=True) -> dict:
    """Black-Scholes-Merton (Garman-Kohlhagen si q es la tasa extranjera) y sus griegas."""
    S, K = np.asarray(S, float), np.asarray(K, float)
    if T <= 0 or sigma <= 0 or (S <= 0).any() or (K <= 0).any():
        raise ValueError("Precio, strike, plazo y volatilidad deben ser positivos.")
    v = sigma * np.sqrt(T)
    d1 = (np.log(S / K) + (r - q + sigma**2 / 2) * T) / v
    d2, s = d1 - v, 1 if call else -1
    dq, dr = np.exp(-q * T), np.exp(-r * T)
    return {"price": s * (S * dq * N(s * d1) - K * dr * N(s * d2)), "delta": s * dq * N(s * d1), "gamma": dq * n(d1) / (S * v),
            "vega": S * dq * n(d1) * np.sqrt(T) / 100, "rho": s * K * T * dr * N(s * d2) / 100,
            "theta": (-S * dq * n(d1) * sigma / (2 * np.sqrt(T)) - s * r * K * dr * N(s * d2) + s * q * S * dq * N(s * d1)) / 365}


def implied_vol(price, S, K, T, r, q, call=True) -> float:
    f = lambda x: float(black_scholes(S, K, T, r, q, x, call)["price"]) - price  # noqa: E731
    try:
        return float(optimize.brentq(f, 1e-6, 5.0, xtol=1e-10))
    except ValueError:
        return float("nan")


def merton_jump(S, K, T, r, q, sigma, lam, mu_j, sig_j, call=True, terms=60) -> float:
    """Merton (1976): suma de precios Black-Scholes ponderados por una Poisson."""
    k = np.exp(mu_j + sig_j**2 / 2) - 1
    lp, tot = lam * (1 + k), 0.0
    for j in range(terms):
        sj = np.sqrt(sigma**2 + j * sig_j**2 / T)
        rj = r - lam * k + j * (mu_j + sig_j**2 / 2) / T
        tot += stats.poisson.pmf(j, lp * T) * float(black_scholes(S, K, T, rj, q, sj, call)["price"])
    return float(tot)


def heston_call(S, K, T, r, q, v0, kappa, theta, xi, rho) -> float:
    """Heston (1993) con la forma estable de la función característica (Albrecher et al., 2007)."""
    F, x = S * np.exp((r - q) * T), np.log(S / K) + (r - q) * T

    def phi(u):
        a = kappa - rho * xi * 1j * u
        d = np.sqrt(a**2 + xi**2 * (1j * u + u**2))
        g = (a - d) / (a + d)
        e = np.exp(-d * T)
        C = kappa * theta / xi**2 * ((a - d) * T - 2 * np.log((1 - g * e) / (1 - g)))
        return np.exp(C + v0 / xi**2 * (a - d) * (1 - e) / (1 - g * e))
    # Lewis (2001): una sola integral
    f = lambda u: (np.exp(1j * u * x) * phi(u - 0.5j)).real / (u**2 + 0.25)  # noqa: E731
    val = integrate.quad(f, 0, 200, limit=400)[0]
    return float(np.exp(-r * T) * (F - np.sqrt(F * K) / np.pi * val))


def sabr_vol(F, K, T, alpha, beta, rho, nu):
    """Hagan et al. (2002), volatilidad lognormal implícita."""
    K = np.asarray(K, float)
    lb, fk = np.log(F / K), (F * K) ** ((1 - beta) / 2)
    z = nu / alpha * fk * lb
    with np.errstate(divide="ignore", invalid="ignore"):
        chi = np.log((np.sqrt(1 - 2 * rho * z + z * z) + z - rho) / (1 - rho))
        zx = np.where(np.abs(z) < 1e-8, 1.0, z / chi)
    den = fk * (1 + (1 - beta) ** 2 / 24 * lb**2 + (1 - beta) ** 4 / 1920 * lb**4)
    c = 1 + ((1 - beta) ** 2 / 24 * alpha**2 / fk**2 + rho * beta * nu * alpha / (4 * fk) + (2 - 3 * rho**2) / 24 * nu**2) * T
    return alpha / den * zx * c


def vasicek_yield(r0, a, b, sigma, T):
    T = np.asarray(T, float)
    B = (1 - np.exp(-a * T)) / a
    A = (B - T) * (b - sigma**2 / (2 * a * a)) - sigma**2 * B**2 / (4 * a)
    return -(A - B * r0) / T


def cir_yield(r0, a, b, sigma, T):
    T = np.asarray(T, float)
    h = np.sqrt(a * a + 2 * sigma**2)
    e = np.exp(h * T) - 1
    d = (a + h) * e + 2 * h
    lnA = 2 * a * b / sigma**2 * np.log(2 * h * np.exp((a + h) * T / 2) / d)
    return -(lnA - 2 * e / d * r0) / T


def bs_crank_nicolson(S0, K, T, r, q, sigma, call=True, space=400, steps=200) -> dict:
    """Crank-Nicolson sobre x = ln S, con dos pasos iniciales implícitos (Rannacher) para amortiguar el pliegue del pago."""
    from scipy.linalg import solve_banded
    w = 6 * sigma * np.sqrt(T) + abs(r - q) * T
    x = np.linspace(np.log(S0) - w, np.log(S0) + w, 2 * (space // 2) + 1)
    dx, dt, s = x[1] - x[0], T / steps, 1 if call else -1
    S = np.exp(x)
    V = np.maximum(s * (S - K), 0)
    a, b = sigma**2 / 2, r - q - sigma**2 / 2
    lo, di, up = a / dx**2 - b / (2 * dx), -2 * a / dx**2 - r, a / dx**2 + b / (2 * dx)
    m, t = len(x), 0.0

    def step(V, h, th, t):
        rhs = V[1:-1] + (1 - th) * h * (lo * V[:-2] + di * V[1:-1] + up * V[2:])
        g = [max(s * (S[i] * np.exp(-q * t) - K * np.exp(-r * t)), 0) for i in (0, -1)]
        rhs[0] += th * h * lo * g[0]
        rhs[-1] += th * h * up * g[1]
        ab = np.zeros((3, m - 2))
        ab[0, 1:], ab[1], ab[2, :-1] = -th * h * up, 1 - th * h * di, -th * h * lo
        return np.r_[g[0], solve_banded((1, 1), ab, rhs), g[1]]
    for _ in range(4):
        t += dt / 2
        V = step(V, dt / 2, 1.0, t)
    for _ in range(steps - 2):
        t += dt
        V = step(V, dt, 0.5, t)
    return {"S": S, "V": V, "price": float(V[m // 2])}
