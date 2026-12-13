"use client";

import React, { useState } from "react";
import QRCode from "qrcode";
import { QrCode, Download, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TeamQrPassProps {
  teamName: string;
  teamCode: string;
}

export function TeamQrPass({ teamName, teamCode }: TeamQrPassProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const normalizedCode = teamCode.trim().toUpperCase();
  const joinUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/squad?join=${encodeURIComponent(normalizedCode)}`
      : `/squad?join=${encodeURIComponent(normalizedCode)}`;
  const whatsappMessage = `You've been called up to ${teamName} on MeshMat. Less group-chat guesswork, more actual tactics. Join the squad directly here: ${joinUrl} (Code: ${normalizedCode})`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

  const handleGenerateQr = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const url = await QRCode.toDataURL(joinUrl, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#022c22",
          light: "#ffffff",
        },
      });
      setQrDataUrl(url);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPass = async () => {
    if (!qrDataUrl || downloading) return;
    setDownloading(true);
    try {
      const width = 640;
      const height = 820;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // High-contrast printable card background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      // Outer border
      ctx.strokeStyle = "#064e3b";
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, width - 36, height - 36);

      // MeshMat header band
      ctx.fillStyle = "#022c22";
      ctx.fillRect(18, 18, width - 36, 108);

      ctx.fillStyle = "#34d399";
      ctx.font = "900 34px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MeshMat", width / 2, 68);

      ctx.fillStyle = "#d1fae5";
      ctx.font = "700 15px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("TEAM ACCESS PASS", width / 2, 102);

      // Team Name
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(teamName.slice(0, 28) || "MeshMat Squad", width / 2, 184);

      // Team Code pill
      ctx.fillStyle = "#ecfdf5";
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 3;
      const pillW = 280;
      const pillH = 68;
      const pillX = (width - pillW) / 2;
      const pillY = 208;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#047857";
      ctx.font = "700 12px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("TEAM CODE", width / 2, pillY + 22);

      ctx.fillStyle = "#022c22";
      ctx.font = "900 32px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(normalizedCode, width / 2, pillY + 54);

      // Scannable QR Code
      const qrCanvas = document.createElement("canvas");
      await QRCode.toCanvas(qrCanvas, joinUrl, {
        width: 340,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#022c22",
          light: "#ffffff",
        },
      });
      ctx.drawImage(qrCanvas, (width - 340) / 2, 306, 340, 340);

      // Join URL footer
      ctx.fillStyle = "#475569";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("Scan to auto-join squad:", width / 2, 692);

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 13px ui-monospace, SFMono-Regular, monospace";
      const displayUrl = joinUrl.length > 56 ? `${joinUrl.slice(0, 53)}...` : joinUrl;
      ctx.fillText(displayUrl, width / 2, 722);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `meshmat-team-${normalizedCode}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-surface-2/80 p-3.5 space-y-3">
      {!qrDataUrl ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={generating}
          data-testid="generate-team-qr-btn"
          onClick={() => void handleGenerateQr()}
          className="w-full gap-2 font-bold"
        >
          <QrCode className="w-4 h-4 text-emerald-400" />
          <span>Generate QR Code</span>
        </Button>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="p-2.5 rounded-xl bg-white shadow-md border border-emerald-400/30">
            <img
              src={qrDataUrl}
              alt={`QR code to join ${teamName}`}
              data-testid="team-qr-image"
              className="w-44 h-44 block"
            />
          </div>
          <p className="text-sm font-mono text-muted break-all px-2">{joinUrl}</p>
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={downloading}
              data-testid="download-team-qr-btn"
              onClick={() => void handleDownloadPass()}
              className="w-full gap-2 font-bold border-emerald-400/40 hover:border-emerald-400"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Download QR Pass</span>
            </Button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="share-whatsapp-qr-btn"
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-bold text-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Share on WhatsApp</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
