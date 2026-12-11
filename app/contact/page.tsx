"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, RotateCcw } from "lucide-react";

const ENQUIRY_TYPES = [
  "Order Issue",
  "Size & Fit",
  "Returns / Exchange",
  "General / Bulk Order",
] as const;

type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export default function ContactPage() {
  const [enquiryType, setEnquiryType] = useState<EnquiryType>("Order Issue");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
  };

  const handleReset = () => {
    setName("");
    setEmail("");
    setMessage("");
    setEnquiryType("Order Issue");
    setSent(false);
  };

  return (
    <main className="w-full min-h-screen bg-white text-zinc-950 flex flex-col justify-center pt-24 md:pt-28 pb-28 md:pb-16 px-4 sm:px-6 antialiased">
      <div className="w-full max-w-lg mx-auto">
        {/* Centered Header */}
        <div className="text-center pb-7 border-b border-zinc-200">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-zinc-400 mb-2">
            STRIDE STYLE SUPPORT
          </p>
          <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-zinc-950 font-streethead">
            CONTACT US
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-2.5 leading-relaxed max-w-md mx-auto">
            Need help with sizing, an order, or an exchange? Pick an enquiry
            type and send us a note—we reply within a few hours.
          </p>
        </div>

        {/* Direct Contact Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-zinc-200 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 text-center">
          <a
            href="mailto:support@stridestyle.in"
            className="py-3.5 px-3 hover:bg-zinc-50 transition-colors"
          >
            <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              Email
            </span>
            <span className="text-xs font-bold text-zinc-950 mt-0.5 inline-block break-all">
              support@stridestyle.in
            </span>
          </a>

          <a
            href="tel:+919800000000"
            className="py-3.5 px-3 hover:bg-zinc-50 transition-colors"
          >
            <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              Phone / WhatsApp
            </span>
            <span className="text-xs font-bold text-zinc-950 mt-0.5 inline-block">
              +91 98000 00000
            </span>
          </a>
        </div>

        {/* Centered Form / Success Card */}
        <div className="mt-7 bg-zinc-50 border border-zinc-200 p-5 sm:p-8">
          {sent ? (
            <div className="space-y-6">
              {/* Top Confirmation Banner */}
              <div className="flex flex-col items-center text-center pt-2">
                <div className="w-11 h-11 bg-zinc-950 text-white flex items-center justify-center mb-4">
                  <Check className="w-5 h-5" strokeWidth={2.5} />
                </div>

                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-1">
                  ENQUIRY LOGGED // CONFIRMED
                </span>

                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-zinc-950 font-streethead">
                  MESSAGE SENT
                </h2>

                <p className="text-xs text-zinc-500 mt-1.5 max-w-xs leading-relaxed">
                  Thanks,{" "}
                  <span className="font-bold text-zinc-950">{name}</span>. Our
                  support team will reply within 2–4 business hours.
                </p>
              </div>

              {/* Clean Summary Spec Box */}
              <div className="bg-white border border-zinc-200 divide-y divide-zinc-200 text-xs">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                    Enquiry Type
                  </span>
                  <span className="font-bold uppercase tracking-wider text-zinc-950">
                    {enquiryType}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400 shrink-0">
                    Reply To
                  </span>
                  <span className="font-semibold text-zinc-950 truncate">
                    {email}
                  </span>
                </div>

                <div className="px-4 py-3 space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                    Note
                  </span>
                  <p className="text-zinc-600 leading-relaxed line-clamp-3">
                    {message}
                  </p>
                </div>
              </div>

              {/* Full-Width Responsive Action Pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-3.5 px-4 bg-white border border-zinc-300 text-zinc-950 text-[11px] font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 hover:border-zinc-950 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Send Another</span>
                </button>

                <Link
                  href="/store"
                  className="py-3.5 px-4 bg-zinc-950 text-white text-[11px] font-bold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5 hover:bg-zinc-800 transition-colors"
                >
                  <span>Back to Store</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Enquiry Type Selector */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">
                  Enquiry Type
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {ENQUIRY_TYPES.map((type) => {
                    const active = enquiryType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setEnquiryType(type)}
                        className={`py-2.5 px-3 text-[11px] font-bold uppercase tracking-wider border text-center transition-colors cursor-pointer ${
                          active
                            ? "bg-zinc-950 text-white border-zinc-950"
                            : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-950"
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Responsive Name + Email Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="name"
                    className="block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
                  >
                    Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="message"
                  className="block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
                >
                  Message
                </label>
                <textarea
                  id="message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-6 bg-zinc-950 text-white text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <span>Send Message</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Footer Note */}
        <p className="text-center text-[11px] text-zinc-400 mt-6">
          Mon – Sat · 10:00 AM – 7:00 PM IST · Mumbai, India
        </p>
      </div>
    </main>
  );
}
