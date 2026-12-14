import QRCode from "qrcode";

/**
 * A QR code for a booking form's link, as a PNG data URL a business can
 * download and print on flyers or show at an event.
 */
export async function bookingFormQrCode(url: string) {
  return await QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 2,
    type: "image/png",
    width: 600,
  });
}

/** A link that opens WhatsApp with the form's link ready to send. */
export function whatsAppShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
