/* Modale interactive de simulation de don (Moncash, Natcash, Sogebank GDS/US, Unibank US/GDS, ZELLE USD) */
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HeartHandshake,
  Loader2,
  X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { useEditorial } from "../../context/EditorialContext";
import { SupportedLanguage } from "../../types/editorial";
import { formatFrenchDate, formatNumberFr } from "../../utils/formatters";
import moncashLogo from "../../../static/images/moncash.png";
import natcashLogo from "../../../static/images/natcash.png";
import sogebankLogo from "../../../static/images/sogebank.png";
import unibankLogo from "../../../static/images/unibank.png";
import zelleLogo from "../../../static/images/zelle.png";

export type DonationMethodId =
  | "moncash"
  | "natcash"
  | "sogebank_gds"
  | "sogebank_us"
  | "unibank_us"
  | "unibank_gds"
  | "zelle_usd";

type CurrencyCode = "GDS" | "USD";
type ChannelKind = "mobile" | "bank" | "zelle";
type DonationStep = "select" | "channel" | "processing" | "receipt";

interface DonationMethodConfig {
  id: DonationMethodId;
  label: string;
  currency: CurrencyCode;
  kind: ChannelKind;
  institution: string;
  accountHolder: string;
  address?: string;
  phone?: string;
  accountDisplay: string;
  routingOrCode?: string;
  channelTag: Record<SupportedLanguage, string>;
}

const PAYMENT_METHOD_LOGOS: Partial<Record<DonationMethodId, string>> = {
  moncash: moncashLogo,
  natcash: natcashLogo,
  sogebank_gds: sogebankLogo,
  sogebank_us: sogebankLogo,
  unibank_us: unibankLogo,
  unibank_gds: unibankLogo,
  zelle_usd: zelleLogo,
};

const PaymentMethodLogo: React.FC<{
  id: DonationMethodId;
  className?: string;
}> = ({ id, className = "w-9 h-9" }) => {
  const src = PAYMENT_METHOD_LOGOS[id];
  if (!src) return null;
  const imageFit = id === "moncash" ? "object-cover" : "object-contain";

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className={`${className} shrink-0 ${imageFit}`}
    />
  );
};

const DONATION_METHODS: DonationMethodConfig[] = [
  {
    id: "moncash",
    label: "Moncash",
    currency: "GDS",
    kind: "mobile",
    institution: "Digicel MonCash Haïti",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    phone: "50937436326",
    accountDisplay: "+509 3743-6326",
    routingOrCode: "MARCHAND-MC-01",
    channelTag: {
      fr: "Portefeuille mobile · GDS",
      en: "Mobile Wallet · GDS",
      es: "Billetera móvil · GDS",
      ht: "Bous mobil · GDS",
    },
  },
  {
    id: "natcash",
    label: "Natcash",
    currency: "GDS",
    kind: "mobile",
    institution: "Natcom NatCash Haïti",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    accountDisplay: "+509 4200-0000",
    routingOrCode: "MARCHAND-NC-02",
    channelTag: {
      fr: "Portefeuille mobile · GDS",
      en: "Mobile Wallet · GDS",
      es: "Billetera móvil · GDS",
      ht: "Bous mobil · GDS",
    },
  },
  {
    id: "sogebank_gds",
    label: "Sogebank GDS",
    currency: "GDS",
    kind: "bank",
    institution: "Sogebank (HTG)",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    phone: "50937436326",
    accountDisplay: "210-129-05-97",
    channelTag: {
      fr: "Virement / Dépôt · HTG",
      en: "Bank Transfer · HTG",
      es: "Transferencia bancaria · HTG",
      ht: "Transfè labank · HTG",
    },
  },
  {
    id: "sogebank_us",
    label: "Sogebank US",
    currency: "USD",
    kind: "bank",
    institution: "Sogebank (USD)",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    phone: "50937436326",
    accountDisplay: "211-1151-565",
    channelTag: {
      fr: "Virement / Dépôt · USD",
      en: "Bank Transfer · USD",
      es: "Transferencia bancaria · USD",
      ht: "Transfè labank · USD",
    },
  },
  {
    id: "unibank_us",
    label: "Unibank USD",
    currency: "USD",
    kind: "bank",
    institution: "Unibank USD",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    phone: "50937436326",
    accountDisplay: "000-2316-2648-5345",
    channelTag: {
      fr: "Virement / Dépôt · USD",
      en: "Bank Transfer · USD",
      es: "Transferencia bancaria · USD",
      ht: "Transfè labank · USD",
    },
  },
  {
    id: "unibank_gds",
    label: "Unibank GDS",
    currency: "GDS",
    kind: "bank",
    institution: "Unibank (HTG)",
    accountHolder: "Remy Jean-Baptiste",
    address: "Jacmel",
    phone: "50937436326",
    accountDisplay: "210-1002-339104 (HTG)",
    channelTag: {
      fr: "Virement / Dépôt · GDS",
      en: "Bank Transfer · GDS",
      es: "Transferencia bancaria · GDS",
      ht: "Transfè labank · GDS",
    },
  },
  {
    id: "zelle_usd",
    label: "ZELLE USD",
    currency: "USD",
    kind: "zelle",
    institution: "ZELLE",
    accountHolder: "Le méridien",
    address: "Marbial",
    accountDisplay: "meridien@gmail.com",
    channelTag: {
      fr: "Transfert instantané · USD",
      en: "Instant Transfer · USD",
      es: "Transferencia instantánea · USD",
      ht: "Transfè imedya · USD",
    },
  },
];

const PRESETS_GDS = [500, 1000, 2500, 5000];
const PRESETS_USD = [5, 15, 25, 50];

interface DonationCopy {
  title: string;
  simNotice: string;
  step1: string;
  step2: string;
  step3: string;
  frequencyLabel: string;
  once: string;
  monthly: string;
  methodLabel: string;
  amountLabel: string;
  customAmount: string;
  donorName: string;
  donorNamePlaceholder: string;
  donorEmail: string;
  donorNote: string;
  donorNotePlaceholder: string;
  continueBtn: string;
  backBtn: string;
  copyLabel: string;
  copiedLabel: string;
  merchantNumber: string;
  merchantCode: string;
  senderPhone: string;
  pinLabel: string;
  sendOtpBtn: string;
  otpGeneratedPrefix: string;
  bankNameLabel: string;
  beneficiaryLabel: string;
  addressLabel: string;
  phoneLabel: string;
  accountNumberLabel: string;
  swiftOrMemoLabel: string;
  referenceLabel: string;
  senderAccountName: string;
  slipNumber: string;
  generateSlipBtn: string;
  zelleTargetLabel: string;
  zelleSenderLabel: string;
  zelleCodeLabel: string;
  confirmSimBtn: string;
  processingTitle: string;
  processingDesc: string;
  receiptTitle: string;
  receiptSubtitle: string;
  receiptRef: string;
  receiptDate: string;
  receiptMethod: string;
  receiptAmount: string;
  receiptFreq: string;
  receiptDonor: string;
  receiptStatus: string;
  receiptStatusVal: string;
  downloadReceipt: string;
  newDonation: string;
  closeBtn: string;
  invalidAmount: string;
  invalidPhone: string;
  invalidPin: string;
  invalidSlip: string;
  invalidZelle: string;
  toastConfirmed: string;
}

const COPY: Record<SupportedLanguage, DonationCopy> = {
  fr: {
    title: "Soutenir la rédaction par un don",
    simNotice:
      "Simulation interactive — aucun débit bancaire réel n’est effectué.",
    step1: "1. Formule & canal",
    step2: "2. Détails de paiement",
    step3: "3. Reçu simulé",
    frequencyLabel: "Fréquence du don",
    once: "Don ponctuel",
    monthly: "Soutien mensuel",
    methodLabel: "Moyen de paiement accepté",
    amountLabel: "Montant du don",
    customAmount: "Autre montant",
    donorName: "Nom du donateur (ou pseudo)",
    donorNamePlaceholder: "Ex. Jean-Marc Joseph (ou Anonyme)",
    donorEmail: "Email pour le reçu (optionnel)",
    donorNote: "Message à la rédaction (optionnel)",
    donorNotePlaceholder: "Un mot d’encouragement pour l’équipe...",
    continueBtn: "Continuer vers",
    backBtn: "Modifier",
    copyLabel: "Copier",
    copiedLabel: "Copié",
    merchantNumber: "Numéro marchand",
    merchantCode: "Code marchand",
    senderPhone: "Votre numéro MonCash / NatCash",
    pinLabel: "Code PIN ou code SMS de confirmation (simulation)",
    sendOtpBtn: "Simuler l’envoi du code SMS",
    otpGeneratedPrefix: "Code SMS simulé :",
    bankNameLabel: "Nom de la banque",
    beneficiaryLabel: "Titulaire du compte",
    addressLabel: "Adresse",
    phoneLabel: "Téléphone",
    accountNumberLabel: "Numéro de compte",
    swiftOrMemoLabel: "Code SWIFT / Référence",
    referenceLabel: "Référence à indiquer",
    senderAccountName: "Titulaire du compte émetteur",
    slipNumber: "Numéro de bordereau ou référence de virement",
    generateSlipBtn: "Générer une référence test",
    zelleTargetLabel: "Compte ZELLE",
    zelleSenderLabel: "Votre email ou téléphone Zelle",
    zelleCodeLabel: "Code de confirmation Zelle (simulation)",
    confirmSimBtn: "Confirmer le don simulé",
    processingTitle: "Validation de la transaction simulée...",
    processingDesc: "Vérification du canal sélectionné en cours.",
    receiptTitle: "Merci pour votre don simulé !",
    receiptSubtitle:
      "La simulation est terminée. Voici votre justificatif récapitulatif.",
    receiptRef: "Référence",
    receiptDate: "Date",
    receiptMethod: "Moyen utilisé",
    receiptAmount: "Montant",
    receiptFreq: "Fréquence",
    receiptDonor: "Donateur",
    receiptStatus: "Statut",
    receiptStatusVal: "Confirmé (simulation)",
    downloadReceipt: "Télécharger le reçu (PDF)",
    newDonation: "Simuler un autre don",
    closeBtn: "Fermer",
    invalidAmount: "Veuillez saisir un montant valide.",
    invalidPhone:
      "Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).",
    invalidPin:
      "Veuillez saisir un code de confirmation d’au moins 4 caractères.",
    invalidSlip:
      "Veuillez saisir le nom de l’émetteur et une référence de virement.",
    invalidZelle:
      "Veuillez saisir votre identifiant Zelle et un code de confirmation.",
    toastConfirmed: "Merci ! Votre don simulé a été enregistré avec succès.",
  },
  en: {
    title: "Support independent journalism",
    simNotice: "Interactive simulation — no real charge is processed.",
    step1: "1. Amount & method",
    step2: "2. Payment details",
    step3: "3. Simulated receipt",
    frequencyLabel: "Donation frequency",
    once: "One-time gift",
    monthly: "Monthly support",
    methodLabel: "Accepted payment method",
    amountLabel: "Contribution amount",
    customAmount: "Custom amount",
    donorName: "Donor name (or alias)",
    donorNamePlaceholder: "e.g. Jean-Marc Joseph (or Anonymous)",
    donorEmail: "Receipt email (optional)",
    donorNote: "Note to the newsroom (optional)",
    donorNotePlaceholder: "A short word of support...",
    continueBtn: "Continue to",
    backBtn: "Back",
    copyLabel: "Copy",
    copiedLabel: "Copied",
    merchantNumber: "Merchant number",
    merchantCode: "Merchant code",
    senderPhone: "Your MonCash / NatCash phone number",
    pinLabel: "Confirmation PIN or SMS code (simulation)",
    sendOtpBtn: "Simulate SMS code",
    otpGeneratedPrefix: "Simulated SMS code:",
    bankNameLabel: "Bank name",
    beneficiaryLabel: "Account holder",
    addressLabel: "Address",
    phoneLabel: "Phone",
    accountNumberLabel: "Account number",
    swiftOrMemoLabel: "SWIFT / Routing",
    referenceLabel: "Transfer reference",
    senderAccountName: "Sender account holder name",
    slipNumber: "Deposit slip or transfer reference",
    generateSlipBtn: "Generate test reference",
    zelleTargetLabel: "ZELLE Account",
    zelleSenderLabel: "Your Zelle email or phone",
    zelleCodeLabel: "Zelle confirmation code (simulation)",
    confirmSimBtn: "Confirm simulated donation",
    processingTitle: "Validating simulated transaction...",
    processingDesc: "Checking selected payment channel.",
    receiptTitle: "Thank you for your simulated donation!",
    receiptSubtitle: "Simulation complete. Here is your summary receipt.",
    receiptRef: "Reference",
    receiptDate: "Date",
    receiptMethod: "Payment method",
    receiptAmount: "Amount",
    receiptFreq: "Frequency",
    receiptDonor: "Donor",
    receiptStatus: "Status",
    receiptStatusVal: "Confirmed (simulation)",
    downloadReceipt: "Download receipt (PDF)",
    newDonation: "Simulate another donation",
    closeBtn: "Close",
    invalidAmount: "Please enter a valid donation amount.",
    invalidPhone: "Please enter a valid phone number (at least 8 digits).",
    invalidPin: "Please enter a confirmation code (at least 4 characters).",
    invalidSlip: "Please enter sender name and transfer reference.",
    invalidZelle: "Please enter your Zelle ID and confirmation code.",
    toastConfirmed: "Thank you! Your simulated donation was completed.",
  },
  es: {
    title: "Apoyar al medio con un donativo",
    simNotice: "Simulación interactiva — no se realiza ningún cobro real.",
    step1: "1. Importe y medio",
    step2: "2. Detalles del pago",
    step3: "3. Recibo simulado",
    frequencyLabel: "Frecuencia",
    once: "Donativo único",
    monthly: "Apoyo mensual",
    methodLabel: "Método de pago aceptado",
    amountLabel: "Importe del donativo",
    customAmount: "Otro importe",
    donorName: "Nombre del donante (o seudónimo)",
    donorNamePlaceholder: "Ej. Jean-Marc Joseph (o Anónimo)",
    donorEmail: "Correo para el recibo (opcional)",
    donorNote: "Mensaje para la redacción (opcional)",
    donorNotePlaceholder: "Un mensaje breve de apoyo...",
    continueBtn: "Continuar con",
    backBtn: "Volver",
    copyLabel: "Copiar",
    copiedLabel: "Copiado",
    merchantNumber: "Número comercial",
    merchantCode: "Código comercial",
    senderPhone: "Su número MonCash / NatCash",
    pinLabel: "PIN o código SMS de confirmación (simulación)",
    sendOtpBtn: "Simular envío de SMS",
    otpGeneratedPrefix: "Código SMS simulado:",
    bankNameLabel: "Nombre del banco",
    beneficiaryLabel: "Titular de la cuenta",
    addressLabel: "Dirección",
    phoneLabel: "Teléfono",
    accountNumberLabel: "Número de cuenta",
    swiftOrMemoLabel: "Código SWIFT / Referencia",
    referenceLabel: "Referencia del depósito",
    senderAccountName: "Titular de la cuenta emisora",
    slipNumber: "Número de comprobante o referencia",
    generateSlipBtn: "Generar referencia de prueba",
    zelleTargetLabel: "Cuenta ZELLE",
    zelleSenderLabel: "Su correo o teléfono Zelle",
    zelleCodeLabel: "Código de confirmación Zelle (simulación)",
    confirmSimBtn: "Confirmar donativo simulado",
    processingTitle: "Validando transacción simulada...",
    processingDesc: "Verificando el canal seleccionado.",
    receiptTitle: "¡Gracias por su donativo simulado!",
    receiptSubtitle: "Simulación finalizada. Aquí tiene su comprobante.",
    receiptRef: "Referencia",
    receiptDate: "Fecha",
    receiptMethod: "Método utilizado",
    receiptAmount: "Importe",
    receiptFreq: "Frecuencia",
    receiptDonor: "Donante",
    receiptStatus: "Estado",
    receiptStatusVal: "Confirmado (simulación)",
    downloadReceipt: "Descargar recibo (PDF)",
    newDonation: "Simular otro donativo",
    closeBtn: "Cerrar",
    invalidAmount: "Introduzca un importe válido.",
    invalidPhone: "Introduzca un número de teléfono válido (mínimo 8 dígitos).",
    invalidPin:
      "Introduzca un código de confirmación de al menos 4 caracteres.",
    invalidSlip: "Introduzca el titular y la referencia de transferencia.",
    invalidZelle:
      "Introduzca su identificador Zelle y el código de confirmación.",
    toastConfirmed: "¡Gracias! Su donativo simulado se completó correctamente.",
  },
  ht: {
    title: "Sipòte redaksyon an ak yon don",
    simNotice:
      "Similasyon entèaktif — okenn lajan reyèl pap retire sou kont ou.",
    step1: "1. Montan ak mwayen",
    step2: "2. Detay peman",
    step3: "3. Resi simile",
    frequencyLabel: "Frekans don an",
    once: "Yon sèl fwa",
    monthly: "Chak mwa",
    methodLabel: "Mwayen peman nou aksepte",
    amountLabel: "Montan don an",
    customAmount: "Lòt montan",
    donorName: "Non donatè a (oswa ti non)",
    donorNamePlaceholder: "Egz. Jean-Marc Joseph (oswa Anonim)",
    donorEmail: "Imèl pou resi a (opsyonèl)",
    donorNote: "Mesaj pou ekip la (opsyonèl)",
    donorNotePlaceholder: "Yon ti mo ankourajman...",
    continueBtn: "Kontinye ak",
    backBtn: "Tounen",
    copyLabel: "Kopye",
    copiedLabel: "Kopye!",
    merchantNumber: "Nimewo komèsan",
    merchantCode: "Kòd komèsan",
    senderPhone: "Nimewo telefòn MonCash / NatCash ou",
    pinLabel: "Kòd PIN oswa kòd SMS konfimasyon (similasyon)",
    sendOtpBtn: "Simile voye kòd SMS",
    otpGeneratedPrefix: "Kòd SMS simile :",
    bankNameLabel: "Non bank lan",
    beneficiaryLabel: "Titilè kont lan",
    addressLabel: "Adrès",
    phoneLabel: "Telefòn",
    accountNumberLabel: "Nimewo kont",
    swiftOrMemoLabel: "Kòd SWIFT / Referans",
    referenceLabel: "Referans pou mete",
    senderAccountName: "Non mèt kont k ap voye a",
    slipNumber: "Nimewo fich depo oswa referans transfè",
    generateSlipBtn: "Kreye yon referans tès",
    zelleTargetLabel: "Kont ZELLE",
    zelleSenderLabel: "Imèl oswa telefòn Zelle ou",
    zelleCodeLabel: "Kòd konfimasyon Zelle (similasyon)",
    confirmSimBtn: "Konfime don simile a",
    processingTitle: "Verifikasyon tranzaksyon simile a...",
    processingDesc: "N ap tcheke kanal peman ou chwazi a.",
    receiptTitle: "Mèsi pou don simile ou a!",
    receiptSubtitle: "Similasyon an fini. Men rezime resi ou a.",
    receiptRef: "Referans",
    receiptDate: "Dat",
    receiptMethod: "Mwayen peman",
    receiptAmount: "Montan",
    receiptFreq: "Frekans",
    receiptDonor: "Donatè",
    receiptStatus: "Estati",
    receiptStatusVal: "Konfime (similasyon)",
    downloadReceipt: "Telechaje resi a (PDF)",
    newDonation: "Simile yon lòt don",
    closeBtn: "Fèmen",
    invalidAmount: "Tanpri mete yon montan ki kòrèk.",
    invalidPhone: "Tanpri mete yon nimewo telefòn ki gen omwen 8 chif.",
    invalidPin: "Tanpri mete yon kòd konfimasyon ki gen omwen 4 karaktè.",
    invalidSlip: "Tanpri mete non moun k ap voye a ak referans transfè a.",
    invalidZelle: "Tanpri mete idantifyan Zelle ou ak kòd konfimasyon an.",
    toastConfirmed: "Mèsi! Don simile ou a anregistre avèk siksè.",
  },
};

export const DonationModal: React.FC = () => {
  const {
    donationModalOpen,
    closeDonationModal,
    settings,
    reader,
    language,
    pushToast,
  } = useEditorial();

  const copy = COPY[language] || COPY.fr;

  const [step, setStep] = useState<DonationStep>("select");
  const [frequency, setFrequency] = useState<"once" | "monthly">("once");
  const [methodId, setMethodId] = useState<DonationMethodId>("moncash");
  const [amountInput, setAmountInput] = useState<string>("1000");
  const [donorName, setDonorName] = useState<string>("");
  const [donorEmail, setDonorEmail] = useState<string>("");
  const [donorNote, setDonorNote] = useState<string>("");

  // Étape 2 : champs spécifiques selon le canal
  const [mobilePhone, setMobilePhone] = useState<string>("");
  const [mobilePin, setMobilePin] = useState<string>("");
  const [simulatedOtp, setSimulatedOtp] = useState<string>("");
  const [bankSenderName, setBankSenderName] = useState<string>("");
  const [bankSlipRef, setBankSlipRef] = useState<string>("");
  const [zelleSender, setZelleSender] = useState<string>("");
  const [zelleCode, setZelleCode] = useState<string>("");

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [receiptRef, setReceiptRef] = useState<string>("");
  const [receiptDate, setReceiptDate] = useState<string>("");

  const selectedMethod = useMemo(
    () =>
      DONATION_METHODS.find((m) => m.id === methodId) || DONATION_METHODS[0],
    [methodId],
  );

  const presets = selectedMethod.currency === "GDS" ? PRESETS_GDS : PRESETS_USD;

  useEffect(() => {
    if (!donationModalOpen) return;
    if (reader.isLoggedIn) {
      if (!donorName && reader.name) setDonorName(reader.name);
      if (!donorEmail && reader.email) setDonorEmail(reader.email);
      if (!bankSenderName && reader.name) setBankSenderName(reader.name);
      if (!zelleSender && reader.email) setZelleSender(reader.email);
    }
  }, [
    bankSenderName,
    donationModalOpen,
    donorEmail,
    donorName,
    reader.email,
    reader.isLoggedIn,
    reader.name,
    zelleSender,
  ]);

  useEffect(() => {
    if (!donationModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && step !== "processing") {
        closeDonationModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeDonationModal, donationModalOpen, step]);

  if (!donationModalOpen) return null;

  const handleSelectMethod = (nextId: DonationMethodId) => {
    const nextMethod = DONATION_METHODS.find((m) => m.id === nextId);
    if (!nextMethod) return;
    const prevCurrency = selectedMethod.currency;
    setMethodId(nextId);
    if (prevCurrency !== nextMethod.currency) {
      setAmountInput(nextMethod.currency === "GDS" ? "1000" : "15");
    }
  };

  const numericAmount = Number(amountInput);
  const isValidAmount =
    Number.isFinite(numericAmount) &&
    numericAmount >= (selectedMethod.currency === "GDS" ? 50 : 1) &&
    numericAmount <= 500_000;

  const formattedAmount = `${formatNumberFr(
    Number.isFinite(numericAmount) ? Math.round(numericAmount * 100) / 100 : 0,
    language,
  )} ${selectedMethod.currency}`;

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(
        () => setCopiedKey((curr) => (curr === key ? null : curr)),
        1800,
      );
    } catch {
      // Fallback silencieux si le presse-papiers est restreint
    }
  };

  const generatedChannelRef = `DON-${selectedMethod.id.toUpperCase()}-${new Date()
    .getFullYear()
    .toString()
    .slice(-2)}${Math.floor(1000 + Math.random() * 9000)}`;

  const handleStep1Continue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount) {
      pushToast(copy.invalidAmount, "warning");
      return;
    }
    setReceiptRef(generatedChannelRef);
    setStep("channel");
  };

  const handleSimulateSmsOtp = () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    setSimulatedOtp(code);
    setMobilePin(code);
  };

  const handleGenerateSlip = () => {
    const ref = `BORD-${Math.floor(100000 + Math.random() * 900000)}`;
    setBankSlipRef(ref);
    if (!bankSenderName.trim()) {
      setBankSenderName(donorName.trim() || "Donateur Démo");
    }
  };

  const handleGenerateZelleCode = () => {
    if (!zelleSender.trim()) {
      setZelleSender(donorEmail.trim() || "donateur@exemple.org");
    }
    setZelleCode(`ZL-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handleConfirmChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMethod.kind === "mobile") {
      const digits = mobilePhone.replace(/\D/g, "");
      if (digits.length < 8) {
        pushToast(copy.invalidPhone, "warning");
        return;
      }
      if (mobilePin.trim().length < 4) {
        pushToast(copy.invalidPin, "warning");
        return;
      }
    } else if (selectedMethod.kind === "bank") {
      if (!bankSenderName.trim() || bankSlipRef.trim().length < 4) {
        pushToast(copy.invalidSlip, "warning");
        return;
      }
    } else if (selectedMethod.kind === "zelle") {
      if (!zelleSender.trim() || zelleCode.trim().length < 4) {
        pushToast(copy.invalidZelle, "warning");
        return;
      }
    }

    setStep("processing");
    window.setTimeout(() => {
      setReceiptDate(new Date().toISOString());
      setStep("receipt");
      pushToast(copy.toastConfirmed, "success");
    }, 950);
  };

  const handleDownloadReceipt = () => {
    const clean = (value: string) =>
      value
        .replace(/[\u202f\u00a0]/g, " ")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/HTG/g, "EUR");

    const resolvedDonor = donorName.trim() || "Donateur anonyme";
    const resolvedRef = receiptRef || generatedChannelRef;
    const formattedDate = formatFrenchDate(
      receiptDate || new Date().toISOString(),
      true,
      language,
    );

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 18;
    const contentWidth = pageWidth - margin * 2;

    // Bandeau supérieur bleu nuit éditorial
    doc.setFillColor(16, 42, 67);
    doc.rect(0, 0, pageWidth, 38, "F");

    // Filet rouge éditorial
    doc.setFillColor(185, 28, 28);
    doc.rect(0, 38, pageWidth, 1.5, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("times", "bold");
    doc.setFontSize(22);
    doc.text(clean(settings.magazineName || "Le Méridien"), margin, 20);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(clean(copy.receiptTitle).toUpperCase(), margin, 29);

    // Encadré montant & statut
    let y = 52;
    doc.setFillColor(250, 248, 244);
    doc.setDrawColor(214, 206, 190);
    doc.rect(margin, y, contentWidth, 26, "FD");

    doc.setTextColor(87, 83, 78);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(clean(copy.receiptAmount).toUpperCase(), margin + 6, y + 8);

    doc.setTextColor(16, 42, 67);
    doc.setFont("times", "bold");
    doc.setFontSize(20);
    doc.text(clean(formattedAmount), margin + 6, y + 19);

    doc.setTextColor(20, 83, 45);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(clean(copy.receiptStatusVal), pageWidth - margin - 6, y + 14, {
      align: "right",
    });

    // Tableau récapitulatif structuré
    y += 36;
    const rows: Array<[string, string]> = [
      [copy.receiptRef, resolvedRef],
      [copy.receiptDate, formattedDate],
      [
        copy.receiptMethod,
        `${selectedMethod.label} (${selectedMethod.institution})`,
      ],
      [
        copy.beneficiaryLabel,
        `${selectedMethod.accountHolder}${selectedMethod.address ? ` - ${selectedMethod.address}` : ""}`,
      ],
      [copy.accountNumberLabel, selectedMethod.accountDisplay],
      ...(selectedMethod.phone
        ? [[copy.phoneLabel, selectedMethod.phone] as [string, string]]
        : []),
      [copy.receiptFreq, frequency === "monthly" ? copy.monthly : copy.once],
      [
        copy.receiptDonor,
        `${resolvedDonor}${donorEmail.trim() ? ` <${donorEmail.trim()}>` : ""}`,
      ],
    ];

    const labelColWidth = 54;
    const valueColWidth = contentWidth - labelColWidth - 8;

    doc.setDrawColor(226, 221, 211);
    for (const [label, rawValue] of rows) {
      const wrapped = doc.splitTextToSize(
        clean(rawValue),
        valueColWidth,
      ) as string[];
      const rowHeight = Math.max(10, wrapped.length * 5.2 + 4.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(87, 83, 78);
      doc.text(clean(label), margin + 3, y + 6);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(20, 20, 19);
      doc.text(wrapped, margin + labelColWidth, y + 6);

      y += rowHeight;
      doc.line(margin, y, margin + contentWidth, y);
    }

    if (donorNote.trim()) {
      y += 8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(87, 83, 78);
      doc.text(clean(copy.donorNote), margin + 3, y);
      y += 5.5;
      doc.setFont("helvetica", "italic");
      doc.setTextColor(20, 20, 19);
      const noteLines = doc.splitTextToSize(
        clean(donorNote.trim()),
        contentWidth - 6,
      ) as string[];
      doc.text(noteLines, margin + 3, y);
      y += noteLines.length * 5.2;
    }

    // Pied de page
    const footerY = 272;
    doc.setDrawColor(214, 206, 190);
    doc.line(margin, footerY - 6, margin + contentWidth, footerY - 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    const noticeLines = doc.splitTextToSize(
      clean(copy.simNotice),
      contentWidth,
    ) as string[];
    doc.text(noticeLines, margin, footerY);

    doc.save(`recu-don-${resolvedRef.toLowerCase()}.pdf`);
  };

  const handleReset = () => {
    setStep("select");
    setMobilePin("");
    setSimulatedOtp("");
    setBankSlipRef("");
    setZelleCode("");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => {
        if (step !== "processing") closeDonationModal();
      }}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête de la modale */}
        <div className="px-6 pt-5 pb-4 border-b border-[#E2DDD3] dark:border-[#262C36] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EFECE5] dark:bg-[#1E2530] border border-[#D6CEBE] dark:border-[#2C333F] text-[#B91C1C] dark:text-red-400 flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="donation-modal-title"
                className="font-editorial text-xl md:text-2xl font-bold text-[#141413] dark:text-[#FAF8F4]"
              >
                {copy.title}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                {settings.magazineName} · {copy.simNotice}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={step === "processing"}
            onClick={closeDonationModal}
            aria-label={copy.closeBtn}
            className="p-1.5 text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-white disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barre de progression éditoriale */}
        <div className="px-6 py-2.5 bg-[#FAF8F4] dark:bg-[#0D1014] border-b border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center gap-4 text-xs">
          <span
            className={
              step === "select"
                ? "font-semibold text-[#102A43] dark:text-sky-300"
                : "text-[#57534E] dark:text-[#9CA3AF]"
            }
          >
            {copy.step1}
          </span>
          <span
            aria-hidden="true"
            className="text-[#D6CEBE] dark:text-[#2C333F]"
          >
            /
          </span>
          <span
            className={
              step === "channel" || step === "processing"
                ? "font-semibold text-[#102A43] dark:text-sky-300"
                : "text-[#57534E] dark:text-[#9CA3AF]"
            }
          >
            {copy.step2}
          </span>
          <span
            aria-hidden="true"
            className="text-[#D6CEBE] dark:text-[#2C333F]"
          >
            /
          </span>
          <span
            className={
              step === "receipt"
                ? "font-semibold text-[#14532D] dark:text-emerald-400"
                : "text-[#57534E] dark:text-[#9CA3AF]"
            }
          >
            {copy.step3}
          </span>
        </div>

        {/* ÉTAPE 1 : CHOIX DU CANAL ET DU MONTANT */}
        {step === "select" && (
          <form
            onSubmit={handleStep1Continue}
            className="p-6 space-y-5 text-xs"
          >
            {/* Fréquence */}
            <div className="space-y-2">
              <span className="font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                {copy.frequencyLabel}
              </span>
              <div className="inline-flex border border-[#D6CEBE] dark:border-[#2C333F] p-1 bg-[#FAF8F4] dark:bg-[#0D1014]">
                <button
                  type="button"
                  onClick={() => setFrequency("once")}
                  className={`px-4 py-1.5 font-semibold transition-colors ${
                    frequency === "once"
                      ? "bg-[#102A43] text-white dark:bg-[#FAF8F4] dark:text-[#141413]"
                      : "text-[#57534E] dark:text-[#D1D5DB]"
                  }`}
                >
                  {copy.once}
                </button>
                <button
                  type="button"
                  onClick={() => setFrequency("monthly")}
                  className={`px-4 py-1.5 font-semibold transition-colors ${
                    frequency === "monthly"
                      ? "bg-[#102A43] text-white dark:bg-[#FAF8F4] dark:text-[#141413]"
                      : "text-[#57534E] dark:text-[#D1D5DB]"
                  }`}
                >
                  {copy.monthly}
                </button>
              </div>
            </div>

            {/* 7 moyens de paiement */}
            <div className="space-y-2">
              <span className="font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                {copy.methodLabel}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DONATION_METHODS.map((method) => {
                  const isActive = method.id === methodId;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => handleSelectMethod(method.id)}
                      className={`text-left p-3 border transition-colors flex items-center justify-between gap-2.5 ${
                        isActive
                          ? "border-[#102A43] dark:border-sky-400 bg-[#FAF8F4] dark:bg-[#0D1014]"
                          : "border-[#E2DDD3] dark:border-[#262C36] hover:border-[#102A43]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PaymentMethodLogo id={method.id} className="w-9 h-9" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#141413] dark:text-[#FAF8F4] truncate">
                            {method.label}
                          </p>
                          <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate">
                            {method.channelTag[language]}
                          </p>
                        </div>
                      </div>
                      {isActive && (
                        <Check className="w-4 h-4 text-[#102A43] dark:text-sky-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Montants */}
            <div className="space-y-2">
              <span className="font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                {copy.amountLabel} ({selectedMethod.currency})
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {presets.map((val) => {
                  const active = Number(amountInput) === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmountInput(String(val))}
                      className={`py-2 px-3 border font-bold tabular-nums transition-colors ${
                        active
                          ? "bg-[#102A43] text-white border-[#102A43] dark:bg-[#FAF8F4] dark:text-[#141413]"
                          : "border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                      }`}
                    >
                      {formatNumberFr(val, language)} {selectedMethod.currency}
                    </button>
                  );
                })}
                <div className="col-span-2 sm:col-span-1 relative">
                  <input
                    type="number"
                    min={selectedMethod.currency === "GDS" ? 50 : 1}
                    max={500000}
                    step={selectedMethod.currency === "GDS" ? "50" : "1"}
                    aria-label={copy.customAmount}
                    placeholder={copy.customAmount}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full h-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums font-semibold focus:outline-none focus:border-[#102A43]"
                  />
                </div>
              </div>
            </div>

            {/* Coordonnées donateur */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="space-y-1 block">
                <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.donorName}
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  placeholder={copy.donorNamePlaceholder}
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent focus:outline-none focus:border-[#102A43]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.donorEmail}
                </span>
                <input
                  type="email"
                  maxLength={120}
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                  placeholder="nom@exemple.org"
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent focus:outline-none focus:border-[#102A43]"
                />
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                {copy.donorNote}
              </span>
              <input
                type="text"
                maxLength={180}
                value={donorNote}
                onChange={(e) => setDonorNote(e.target.value)}
                placeholder={copy.donorNotePlaceholder}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent focus:outline-none focus:border-[#102A43]"
              />
            </label>

            <div className="pt-3 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-3">
              <span className="font-editorial text-lg font-bold tabular-nums text-[#141413] dark:text-[#FAF8F4]">
                {formattedAmount}
                {frequency === "monthly" && (
                  <span className="text-xs font-normal text-[#57534E] dark:text-[#9CA3AF]">
                    {" "}
                    /{" "}
                    {language === "en"
                      ? "mo"
                      : language === "ht"
                        ? "mwa"
                        : "mois"}
                  </span>
                )}
              </span>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-[#FAF8F4] dark:text-[#141413] dark:hover:bg-[#E2DDD3] font-semibold whitespace-nowrap"
              >
                {copy.continueBtn} {selectedMethod.label}
              </button>
            </div>
          </form>
        )}

        {/* ÉTAPE 2 : SIMULATION DU CANAL SÉLECTIONNÉ */}
        {step === "channel" && (
          <form
            onSubmit={handleConfirmChannel}
            className="p-6 space-y-5 text-xs"
          >
            <div className="p-3.5 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PaymentMethodLogo id={selectedMethod.id} className="w-9 h-9" />
                <div>
                  <p className="font-bold text-sm text-[#141413] dark:text-[#FAF8F4]">
                    {selectedMethod.label} · {selectedMethod.institution}
                  </p>
                  <p className="text-[#57534E] dark:text-[#9CA3AF]">
                    {frequency === "monthly" ? copy.monthly : copy.once}
                  </p>
                </div>
              </div>
              <span className="font-editorial text-2xl font-bold tabular-nums text-[#102A43] dark:text-sky-300">
                {formattedAmount}
              </span>
            </div>

            {selectedMethod.kind === "mobile" && (
              <div className="space-y-4">
                <div className="p-4 border border-[#E2DDD3] dark:border-[#262C36] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.merchantNumber} :
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold tabular-nums">
                        {selectedMethod.accountDisplay}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            "merchant-num",
                            selectedMethod.accountDisplay,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                      >
                        {copiedKey === "merchant-num" ? (
                          <>
                            <Check className="w-3 h-3" /> {copy.copiedLabel}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> {copy.copyLabel}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.beneficiaryLabel} :
                    </span>
                    <span className="font-semibold">
                      {selectedMethod.accountHolder}
                    </span>
                  </div>
                  {selectedMethod.routingOrCode && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#57534E] dark:text-[#9CA3AF]">
                        {copy.merchantCode} :
                      </span>
                      <span className="font-mono font-semibold">
                        {selectedMethod.routingOrCode}
                      </span>
                    </div>
                  )}
                </div>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                    {copy.senderPhone} *
                  </span>
                  <input
                    type="tel"
                    required
                    value={mobilePhone}
                    onChange={(e) => setMobilePhone(e.target.value)}
                    placeholder="+509 34 00 0000"
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
                  />
                </label>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.pinLabel} *
                    </span>
                    <button
                      type="button"
                      onClick={handleSimulateSmsOtp}
                      className="px-2.5 py-1 border border-[#102A43] text-[#102A43] dark:border-sky-400 dark:text-sky-300 font-semibold hover:bg-[#102A43] hover:text-white"
                    >
                      {copy.sendOtpBtn}
                    </button>
                  </div>
                  {simulatedOtp && (
                    <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      {copy.otpGeneratedPrefix} <strong>{simulatedOtp}</strong>
                    </p>
                  )}
                  <input
                    type="password"
                    required
                    maxLength={8}
                    value={mobilePin}
                    onChange={(e) => setMobilePin(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
                  />
                </div>
              </div>
            )}

            {selectedMethod.kind === "bank" && (
              <div className="space-y-4">
                <div className="p-4 border border-[#E2DDD3] dark:border-[#262C36] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.bankNameLabel} :
                    </span>
                    <span className="font-semibold">
                      {selectedMethod.institution}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.beneficiaryLabel} :
                    </span>
                    <span className="font-semibold">
                      {selectedMethod.accountHolder}
                    </span>
                  </div>
                  {selectedMethod.address && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#57534E] dark:text-[#9CA3AF]">
                        {copy.addressLabel} :
                      </span>
                      <span className="font-medium">
                        {selectedMethod.address}
                      </span>
                    </div>
                  )}
                  {selectedMethod.phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#57534E] dark:text-[#9CA3AF]">
                        {copy.phoneLabel} :
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums font-medium">
                          {selectedMethod.phone}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              "bank-phone",
                              selectedMethod.phone || "",
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                        >
                          {copiedKey === "bank-phone" ? (
                            <>
                              <Check className="w-3 h-3" /> {copy.copiedLabel}
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> {copy.copyLabel}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.accountNumberLabel} :
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold tabular-nums">
                        {selectedMethod.accountDisplay}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            "bank-acct",
                            selectedMethod.accountDisplay,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                      >
                        {copiedKey === "bank-acct" ? (
                          <>
                            <Check className="w-3 h-3" /> {copy.copiedLabel}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> {copy.copyLabel}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.referenceLabel} :
                    </span>
                    <span className="font-mono font-semibold">
                      {receiptRef}
                    </span>
                  </div>
                </div>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                    {copy.senderAccountName} *
                  </span>
                  <input
                    type="text"
                    required
                    value={bankSenderName}
                    onChange={(e) => setBankSenderName(e.target.value)}
                    placeholder="Ex. Jean-Marc Joseph"
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.slipNumber} *
                    </span>
                    <button
                      type="button"
                      onClick={handleGenerateSlip}
                      className="px-2.5 py-1 border border-[#102A43] text-[#102A43] dark:border-sky-400 dark:text-sky-300 font-semibold hover:bg-[#102A43] hover:text-white"
                    >
                      {copy.generateSlipBtn}
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={bankSlipRef}
                    onChange={(e) => setBankSlipRef(e.target.value)}
                    placeholder="BORD-123456"
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-mono"
                  />
                </div>
              </div>
            )}

            {selectedMethod.kind === "zelle" && (
              <div className="space-y-4">
                <div className="p-4 border border-[#E2DDD3] dark:border-[#262C36] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.bankNameLabel} :
                    </span>
                    <span className="font-semibold">
                      {selectedMethod.institution}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.beneficiaryLabel} :
                    </span>
                    <span className="font-semibold">
                      {selectedMethod.accountHolder}
                    </span>
                  </div>
                  {selectedMethod.address && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#57534E] dark:text-[#9CA3AF]">
                        {copy.addressLabel} :
                      </span>
                      <span className="font-medium">
                        {selectedMethod.address}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.zelleTargetLabel} :
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">
                        {selectedMethod.accountDisplay}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            "zelle-id",
                            selectedMethod.accountDisplay,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                      >
                        {copiedKey === "zelle-id" ? (
                          <>
                            <Check className="w-3 h-3" /> {copy.copiedLabel}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> {copy.copyLabel}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.referenceLabel} :
                    </span>
                    <span className="font-mono font-semibold">
                      {receiptRef}
                    </span>
                  </div>
                </div>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                    {copy.zelleSenderLabel} *
                  </span>
                  <input
                    type="text"
                    required
                    value={zelleSender}
                    onChange={(e) => setZelleSender(e.target.value)}
                    placeholder="donateur@exemple.org / +1 305..."
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#57534E] dark:text-[#9CA3AF]">
                      {copy.zelleCodeLabel} *
                    </span>
                    <button
                      type="button"
                      onClick={handleGenerateZelleCode}
                      className="px-2.5 py-1 border border-[#102A43] text-[#102A43] dark:border-sky-400 dark:text-sky-300 font-semibold hover:bg-[#102A43] hover:text-white"
                    >
                      {copy.generateSlipBtn}
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={zelleCode}
                    onChange={(e) => setZelleCode(e.target.value)}
                    placeholder="ZL-123456"
                    className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-mono"
                  />
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep("select")}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43] font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> {copy.backBtn}
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#B91C1C] hover:bg-[#991B1B] text-white font-semibold"
              >
                {copy.confirmSimBtn}
              </button>
            </div>
          </form>
        )}

        {/* TRAITEMENT SIMULÉ */}
        {step === "processing" && (
          <div className="p-10 text-center space-y-4">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-[#102A43] dark:text-sky-300" />
            <h3 className="font-editorial text-2xl font-bold">
              {copy.processingTitle}
            </h3>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              {copy.processingDesc} ({selectedMethod.label} · {formattedAmount})
            </p>
          </div>
        )}

        {/* ÉTAPE 3 : REÇU DE DON SIMULÉ */}
        {step === "receipt" && (
          <div className="p-6 space-y-5 text-xs">
            <div className="text-center space-y-2 py-2">
              <CheckCircle2 className="w-10 h-10 mx-auto text-[#14532D] dark:text-emerald-400" />
              <h3 className="font-editorial text-2xl font-bold text-[#141413] dark:text-[#FAF8F4]">
                {copy.receiptTitle}
              </h3>
              <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
                {copy.receiptSubtitle}
              </p>
            </div>

            <dl className="border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014] divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptRef}
                </dt>
                <dd className="font-mono font-bold tabular-nums">
                  {receiptRef}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptDate}
                </dt>
                <dd className="tabular-nums">
                  {formatFrenchDate(
                    receiptDate || new Date().toISOString(),
                    true,
                    language,
                  )}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptMethod}
                </dt>
                <dd className="font-semibold inline-flex items-center gap-2">
                  <PaymentMethodLogo
                    id={selectedMethod.id}
                    className="w-5 h-5"
                  />
                  <span>
                    {selectedMethod.label} · {selectedMethod.institution}
                  </span>
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.beneficiaryLabel}
                </dt>
                <dd className="font-medium">
                  {selectedMethod.accountHolder}
                  {selectedMethod.address ? ` · ${selectedMethod.address}` : ""}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptAmount}
                </dt>
                <dd className="font-editorial text-lg font-bold tabular-nums">
                  {formattedAmount}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptFreq}
                </dt>
                <dd>{frequency === "monthly" ? copy.monthly : copy.once}</dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptDonor}
                </dt>
                <dd className="font-medium">
                  {donorName.trim() || "Donateur anonyme"}
                </dd>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#57534E] dark:text-[#9CA3AF]">
                  {copy.receiptStatus}
                </dt>
                <dd className="font-semibold text-[#14532D] dark:text-emerald-400">
                  {copy.receiptStatusVal}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43] font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> {copy.downloadReceipt}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43] font-semibold"
                >
                  {copy.newDonation}
                </button>
                <button
                  type="button"
                  onClick={closeDonationModal}
                  className="px-4 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F]"
                >
                  {copy.closeBtn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
