"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, RotateCcw, Mail, Phone } from "lucide-react";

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
    <main className="w-full min-h-screen bg-white text-zinc-950 pt-20 md:pt-28 pb-28 md:pb-20 px-4 sm:px-6 lg:px-12 antialiased selection:bg-zinc-950 selection:text-white">
      <div className="w-full max-w-2xl mx-auto">
        {/* Header Matched to Store Page */}
        <div className="pb-6 border-b border-zinc-200">
          <div className="inline-flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Stride Style Support
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-zinc-950 font-streethead leading-none">
            Contact Us
          </h1>

          <p className="text-xs sm:text-sm text-zinc-600 mt-3 leading-relaxed">
            Questions about sizing, an active order, or an exchange? Choose a
            topic below and send a note—our team replies within a few hours.
          </p>
        </div>

        {/* Direct Contact Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-zinc-200 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200">
          <a
            href="mailto:support@stridestyle.in"
            className="flex items-center justify-between sm:justify-start gap-3 py-4 px-1 sm:px-4 hover:bg-zinc-50 transition-colors"
          >
            <Mail className="w-4 h-4 text-zinc-950 shrink-0" />
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                Email
              </span>
              <span className="text-xs sm:text-sm font-bold text-zinc-950 break-all">
                support@stridestyle.in
              </span>
            </div>
          </a>

          <a
            href="tel:+919800000000"
            className="flex items-center justify-between sm:justify-start gap-3 py-4 px-1 sm:px-4 hover:bg-zinc-50 transition-colors"
          >
            <Phone className="w-4 h-4 text-zinc-950 shrink-0" />
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                Phone &amp; WhatsApp
              </span>
              <span className="text-xs sm:text-sm font-bold text-zinc-950">
                +91 98000 00000
              </span>
            </div>
          </a>
        </div>

        {/* Form or Confirmation View */}
        <div className="mt-6 sm:mt-8 bg-zinc-50 border border-zinc-200 p-5 sm:p-8">
          {sent ? (
            <div className="space-y-6">
              <div className="flex flex-col items-center text-center pt-1">
                <div className="w-12 h-12 bg-zinc-950 text-white flex items-center justify-center mb-4">
                  <Check className="w-5 h-5" strokeWidth={2.5} />
                </div>

                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-zinc-950 font-streethead">
                  Message Sent
                </h2>

                <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 max-w-sm leading-relaxed">
                  Thanks,{" "}
                  <span className="font-bold text-zinc-950">{name}</span>. We
                  have received your enquiry and will reply shortly.
                </p>
              </div>

              <div className="bg-white border border-zinc-200 divide-y divide-zinc-200 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Topic
                  </span>
                  <span className="font-bold text-zinc-950">{enquiryType}</span>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 shrink-0">
                    Email
                  </span>
                  <span className="font-semibold text-zinc-950 truncate">
                    {email}
                  </span>
                </div>

                <div className="px-4 py-3 space-y-1">
                  <span className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Message
                  </span>
                  <p className="text-zinc-700 leading-relaxed">{message}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-3.5 px-4 bg-white border border-zinc-300 text-zinc-950 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:border-zinc-950 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Send Another</span>
                </button>

                <Link
                  href="/store"
                  className="py-3.5 px-4 bg-zinc-950 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:bg-zinc-800 transition-colors"
                >
                  <span>Back to Store</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Enquiry Type */}
              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Enquiry Type
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ENQUIRY_TYPES.map((type) => {
                    const active = enquiryType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setEnquiryType(type)}
                        className={`py-3 px-3.5 text-xs font-bold uppercase tracking-wider border text-left sm:text-center transition-colors cursor-pointer ${
                          active
                            ? "bg-zinc-950 text-white border-zinc-950"
                            : "bg-white text-zinc-800 border-zinc-200 hover:border-zinc-950"
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="name"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-500"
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
                    className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-500"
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
                    className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Message */}
              <div className="space-y-1.5">
                <label
                  htmlFor="message"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-500"
                >
                  Message
                </label>
                <textarea
                  id="message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Include your order ID or size question..."
                  className="w-full bg-white border border-zinc-200 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-6 bg-zinc-950 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <span>Send Message</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-zinc-500 mt-6">
          Mon – Sat · 10:00 AM – 7:00 PM IST · Mumbai, India
        </p>
      </div>
    </main>
  );
}
