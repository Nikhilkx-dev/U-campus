"use client";
import { useState, useCallback } from "react";
import { api } from "../../lib/api";
import { useRouter } from "next/navigation";

/**
 * PaymentButton — Opens Razorpay checkout modal for a given UCampus order.
 *
 * Props:
 *   ucampusOrderId — MongoDB _id of the order
 *   amount         — total amount in INR (for display only; backend controls actual amount)
 *   onSuccess      — optional callback after successful payment
 */
export default function PaymentButton({ ucampusOrderId, amount, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const router = useRouter();

  const loadRazorpayScript = useCallback(() => {
    return new Promise((resolve, reject) => {
      // Don't load twice
      if (window.Razorpay) return resolve();

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Failed to load Razorpay SDK."));
      document.body.appendChild(script);
    });
  }, []);

  const handlePayment = async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. Create Razorpay order on backend
      const { data } = await api.payment.createOrder(ucampusOrderId);

      // 2. Load Razorpay checkout script
      await loadRazorpayScript();

      // 3. Open Razorpay modal
      const rzp = new window.Razorpay({
        key: data.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: data.amount,
        currency: data.currency,
        order_id: data.razorpayOrderId,
        name: "UCampus",
        description: `Order #${ucampusOrderId.slice(-8).toUpperCase()}`,
        theme: { color: "#C8102E" },

        config: {
          display: {
            blocks: {
              upi: {
                name: "Pay via UPI",
                instruments: [{ method: "upi" }],
              },
            },
            sequence: ["block.upi"],
            preferences: { show_default_blocks: true },
          },
        },

        handler: async (response) => {
          try {
            await api.payment.verify({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              ucampusOrderId,
            });
            onSuccess?.();
            router.push(`/orders/${ucampusOrderId}`);
          } catch (verifyErr) {
            setError("Payment verification failed. Please contact support.");
            setLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            setLoading(false);
            setError(null);
          },
        },
      });

      rzp.on("payment.failed", (response) => {
        setError(
          response.error?.description || "Payment failed. Please try again."
        );
        setLoading(false);
      });

      rzp.open();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Could not initiate payment.";
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div style={{ width: "100%" }}>
      <button
        onClick={handlePayment}
        disabled={loading}
        style={{
          width: "100%",
          padding: "15px",
          background: loading
            ? "#e0e0e0"
            : "linear-gradient(135deg,#C8102E,#e8431a)",
          border: "none",
          borderRadius: "14px",
          color: loading ? "#999" : "#fff",
          fontSize: "16px",
          fontWeight: 800,
          cursor: loading ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          fontFamily: "inherit",
          transition: "all 0.2s ease",
          boxShadow: loading
            ? "none"
            : "0 4px 16px rgba(200,16,46,.3)",
        }}
      >
        {loading ? (
          <>
            <span
              style={{
                display: "inline-block",
                width: "18px",
                height: "18px",
                border: "3px solid rgba(0,0,0,.15)",
                borderTopColor: "#999",
                borderRadius: "50%",
                animation: "spin 0.8s linear infinite",
              }}
            />
            Opening payment…
          </>
        ) : (
          `💳 Pay ₹${amount}`
        )}
      </button>

      {error && (
        <div
          style={{
            marginTop: "10px",
            padding: "10px 14px",
            borderRadius: "10px",
            background: "#fef2f2",
            border: "1.5px solid #fecaca",
            color: "#dc2626",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          ⚠️ {error}
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
