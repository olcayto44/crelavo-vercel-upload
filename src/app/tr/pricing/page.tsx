import {businessCheckoutLinks} from "@/lib/business-checkout";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { PricingPageBody } from "@/components/PricingPageBody";
export const metadata: Metadata = {title:"Crelavo Fiyatlandırma ve Kredi Paketleri",description:"Crelavo aylık ve yıllık abonelikleri, üretim kredileri ve tek seferlik paketler. Fiyatları ve ödeme koşullarını inceleyin.",alternates:{canonical:"/tr/pricing",languages:{"tr-TR":"/tr/pricing","en-US":"/pricing","x-default":"/pricing"}}};
export default function TurkishPricingPage(){return <><Header languageOverride="tr"/><main lang="tr-TR"><PricingPageBody checkoutLinks={businessCheckoutLinks()} locale="tr"/></main></>;}
