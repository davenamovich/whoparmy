import { notFound, redirect } from "next/navigation";
import { getSessionOperator } from "@/lib/site-gate";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export default async function AnalyticsPage(){ if(!(await getSessionOperator())) notFound(); redirect("/admin?tab=overview"); }
