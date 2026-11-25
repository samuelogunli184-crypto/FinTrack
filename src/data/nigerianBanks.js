import GTBankLogo from "../assets/banks/gtbank.svg";
import ZenithLogo from "../assets/banks/zenith.svg";
import AccessBankLogo from "../assets/banks/access-bank.svg";
import FirstBankLogo from "../assets/banks/firstbank.svg";
import UbaLogo from "../assets/banks/uba.svg";
import OPayLogo from "../assets/banks/opay.svg";
import PalmPayLogo from "../assets/banks/palmpay.svg";
import ProvidusLogo from "../assets/banks/providus.svg";
import CoronationLogo from "../assets/banks/coronation.svg";
import RandMerchantLogo from "../assets/banks/rand-merchant.svg";
import AlternativeBankLogo from "../assets/banks/alternative-bank.svg";

const rawNigerianBanks = [
  ["Access Bank Plc", "Commercial", AccessBankLogo, ["Access", "Access Bank"]],
  ["Alpha Morgan Bank Limited", "Commercial", null, ["Alpha Morgan"]],
  ["Citibank Nigeria Limited", "Commercial", null, ["Citi", "Citibank"]],
  ["Ecobank Nigeria Plc", "Commercial", null, ["Ecobank"]],
  ["Fidelity Bank Plc", "Commercial", null, ["Fidelity"]],
  ["First Bank Nigeria Limited", "Commercial", FirstBankLogo, ["FirstBank", "First Bank of Nigeria"]],
  ["First City Monument Bank Plc", "Commercial", null, ["FCMB", "First City Monument Bank"]],
  ["Globus Bank Limited", "Commercial", null, ["Globus"]],
  ["Greenwich Bank Limited", "Commercial", null, ["Greenwich"]],
  ["Guaranty Trust Bank Plc", "Commercial", GTBankLogo, ["GTBank", "GTB", "GTCO", "Guaranty Trust Bank"]],
  ["Keystone Bank Limited", "Commercial", null, ["Keystone"]],
  ["Nova Commercial Bank Limited", "Commercial", null, ["Nova Bank"]],
  ["Optimus Bank", "Commercial", null, ["Optimus"]],
  ["Parallex Bank Ltd", "Commercial", null, ["Parallex"]],
  ["Polaris Bank Plc", "Commercial", null, ["Polaris"]],
  ["Premium Trust Bank", "Commercial", null, ["PremiumTrust", "Premium Trust"]],
  ["Providus Bank", "Commercial", ProvidusLogo, ["Providus"]],
  ["Signature Bank Limited", "Commercial", null, ["Signature"]],
  ["Stanbic IBTC Bank Plc", "Commercial", null, ["Stanbic", "Stanbic IBTC"]],
  ["Standard Chartered Bank Nigeria Ltd.", "Commercial", null, ["Standard Chartered"]],
  ["Sterling Bank Plc", "Commercial", null, ["Sterling"]],
  ["SunTrust Bank Nigeria Limited", "Commercial", null, ["SunTrust"]],
  ["Tatum Bank Limited", "Commercial", null, ["Tatum"]],
  ["Titan Trust Bank Ltd", "Commercial", null, ["Titan Trust"]],
  ["Union Bank of Nigeria Plc", "Commercial", null, ["Union Bank", "Union"]],
  ["United Bank For Africa Plc", "Commercial", UbaLogo, ["UBA", "United Bank for Africa"]],
  ["Unity Bank Plc", "Commercial", null, ["Unity"]],
  ["Wema Bank Plc", "Commercial", null, ["Wema"]],
  ["Zenith Bank Plc", "Commercial", ZenithLogo, ["Zenith"]],
  ["Coronation Merchant Bank", "Merchant", CoronationLogo, ["Coronation"]],
  ["FSDH Merchant Bank", "Merchant", null, ["FSDH"]],
  ["Quest Merchant Bank", "Merchant", null, ["Quest"]],
  ["Rand Merchant Bank", "Merchant", RandMerchantLogo, ["Rand Merchant Bank"]],
  ["Alternative Bank Limited", "Non-Interest", AlternativeBankLogo, ["AltBank", "The Alternative Bank"]],
  ["Jaiz Bank Plc", "Non-Interest", null, ["Jaiz"]],
  ["Lotus Bank Ltd", "Non-Interest", null, ["Lotus"]],
  ["Summit Bank Limited", "Non-Interest", null, ["Summit Bank"]],
  ["TAJ", "Non-Interest", null, ["Taj Bank", "TAJBank"]],
  ["9 PSB Ltd", "Payment Service", null, ["9mobile PSB", "9 PSB"]],
  ["Hope PSB Ltd", "Payment Service", null, ["Hope PSB"]],
  ["Momo Payment Service Bank", "Payment Service", null, ["MoMo PSB", "Momo"]],
  ["Moneymaster PSB Ltd", "Payment Service", null, ["MoneyMaster PSB"]],
  ["OPay Digital Services Limited", "Payment Service", OPayLogo, ["OPay"]],
  ["PalmPay Limited", "Payment Service", PalmPayLogo, ["PalmPay"]],
  ["Smartcash PSB Limited", "Payment Service", null, ["SmartCash PSB", "Smartcash"]],
];

function sortBanks(a, b) {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });
}

export const nigerianBanks = rawNigerianBanks
  .map(([name, category, logo, aliases]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    name,
    category,
    logo,
    aliases,
  }))
  .sort(sortBanks);

export const BANK_CATEGORIES = ["All", "Commercial", "Merchant", "Non-Interest", "Payment Service"];

