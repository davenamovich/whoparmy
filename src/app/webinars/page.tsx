import { redirect } from "next/navigation";

/**
 * /webinars — Pat's Factory Webinar Lab grid (Dave, 2026-12-01).
 * The grid itself is a permanent static page in public/ (webinars.html,
 * films hosted on the pat-factory-webinars Pages project); this route
 * gives it the clean /webinars URL. Gate-exempt like /webinar: a public
 * watch surface that renders no member data.
 */
export default function WebinarsPage() {
  redirect("/webinars.html");
}
