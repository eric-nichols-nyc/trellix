import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import {
  CTA,
  Features,
  Footer,
  Header,
  Hero,
  Testimonials,
  Workflow,
} from "./_components";

async function HomePage() {
  const { data } = await auth.getSession();
  if (data?.user) {
    redirect("/w");
  }
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-16">
        <Hero />
        <Features />
        <Workflow />
        <Testimonials />
        <CTA />
        <Footer />
      </main>
    </div>
  );
}

export default HomePage;
