"use client";

import { useState } from "react";
import { formatNpr } from "@/lib/shop/constants";

export function OrderPaymentCards({
  orderId,
  totalNpr,
  esewa,
  bank,
}: {
  orderId: string;
  totalNpr: number;
  esewa: {
    accountName: string;
    esewaId: string;
    qrPublicUrl: string;
  };
  bank: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    logoPublicUrl: string;
    qrPublicUrl: string;
  };
}) {
  const [copiedKey, setCopiedKey] = useState<string>("");

  async function copyValue(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? "" : prev)), 2000);
    } catch {
      /* ignore */
    }
  }

  const waText = encodeURIComponent(
    `Hello Nepatronix, I have placed Shop Order ${orderId} (${formatNpr(totalNpr)}). Sharing my payment screenshot here.`
  );

  return (
    <section className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm">
      {/* Top Payment Instruction Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#020617] px-6 py-4 text-white">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-400">
            Scan Either QR Below to Complete Payment
          </p>
          <p className="mt-0.5 text-sm text-slate-300">
            Amount to Pay:{" "}
            <span className="text-lg font-extrabold text-white">{formatNpr(totalNpr)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs">
            <span className="text-slate-300">Remarks:</span>
            <strong className="font-mono text-sm text-white">{orderId}</strong>
            <button
              type="button"
              onClick={() => copyValue("orderId", orderId)}
              className="rounded-md bg-[#C1121F] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#a00f1a]"
            >
              {copiedKey === "orderId" ? "Copied!" : "Copy"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 print:hidden"
          >
            Print / Save Receipt
          </button>
        </div>
      </div>

      {/* Dual QR Grid: Global IME Bank + eSewa */}
      <div className="grid gap-6 p-6 md:grid-cols-2">
        {/* Card 1: Global IME Bank QR */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bank.logoPublicUrl}
                alt={bank.bankName}
                className="h-9 w-auto object-contain"
              />
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0a3d62]">
                Mobile Banking / Fonepay
              </span>
            </div>

            <div className="my-5 flex justify-center">
              <div className="rounded-2xl border-2 border-slate-100 bg-white p-3 shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bank.qrPublicUrl}
                  alt="Global IME Bank Payment QR"
                  width={220}
                  height={220}
                  className="h-52 w-52 object-contain"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-bold text-[#020617]">{bank.accountName}</p>
            <p className="mt-0.5 text-slate-500">{bank.bankName}</p>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
              <span className="font-mono text-xs font-bold text-[#0a3d62]">
                A/C: {bank.accountNumber}
              </span>
              <div className="flex items-center gap-1.5 print:hidden">
                <button
                  type="button"
                  onClick={() => copyValue("bankAc", bank.accountNumber)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copiedKey === "bankAc" ? "Copied!" : "Copy A/C"}
                </button>
                <a
                  href={bank.qrPublicUrl}
                  download={`nepatronix-global-ime-qr-${orderId}.png`}
                  className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0a3d62] hover:bg-slate-100"
                >
                  Download QR
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: eSewa Wallet QR (High-contrast crisp card matching Global IME Bank) */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-lg font-extrabold text-white shadow-sm"
                  style={{ backgroundColor: "#60BB46" }}
                >
                  e
                </span>
                <span className="text-2xl font-extrabold tracking-tight text-[#020617]">
                  Sewa
                </span>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                eSewa Wallet QR
              </span>
            </div>

            <div className="my-5 flex justify-center">
              <div className="rounded-2xl border-2 border-slate-100 bg-white p-3 shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={esewa.qrPublicUrl}
                  alt="eSewa Payment QR"
                  width={220}
                  height={220}
                  className="h-52 w-52 object-contain"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-bold text-[#020617]">{esewa.accountName}</p>
            <p className="mt-0.5 text-slate-500">eSewa Wallet · Instant Transfer</p>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
              <span className="font-mono text-xs font-bold text-emerald-700">
                eSewa ID: {esewa.esewaId}
              </span>
              <div className="flex items-center gap-1.5 print:hidden">
                <button
                  type="button"
                  onClick={() => copyValue("esewaId", esewa.esewaId)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copiedKey === "esewaId" ? "Copied!" : "Copy ID"}
                </button>
                <a
                  href={esewa.qrPublicUrl}
                  download={`nepatronix-esewa-qr-${orderId}.png`}
                  className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  style={{ backgroundColor: "#60BB46" }}
                >
                  Download QR
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Payment Verification CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-600 print:hidden">
        <p>
          After paying, share your payment screenshot with Order ID <strong>{orderId}</strong> for fast dispatch.
        </p>
        <a
          href={`https://wa.me/9779803661701?text=${waText}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          style={{ backgroundColor: "#16a34a" }}
        >
          Send Payment Screenshot on WhatsApp ↗
        </a>
      </div>
    </section>
  );
}
