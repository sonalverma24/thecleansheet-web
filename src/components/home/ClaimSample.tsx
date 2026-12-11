import Link from "next/link";
import { Reveal } from "@/components/motion/Motion";
import { T } from "@/components/site-copy/SiteCopy";
import { ClaimCard, QuestionList } from "./ClaimInteractive";

/* "How the analyser reads a claim". The questions tick and the card plays its
   steps when they scroll into view (ClaimInteractive). The card is a SAMPLE: the pack
   image is a pre-blurred file (the original never ships) and no brand is named
   anywhere in it. */

const QUESTIONS = [
  "Is the study relevant to the claim being made?",
  "Was the finished product tested, or just an ingredient?",
  "Do the results apply to the people it’s marketed to?",
  "Is the evidence still current for this formula?",
];

export default function ClaimSample() {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pb-14 sm:pb-[120px] grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center">
      <Reveal>
        <div className="flex flex-col gap-4 md:gap-[22px]">
          <span className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179]"><T k="home.claim.eyebrow">HOW THE ANALYSER READS A CLAIM</T></span>
          <h2 className="font-display font-light text-[clamp(36px,4.6vw,60px)] leading-[1.02] tracking-[-0.02em] text-[#282828]">
            <T k="home.claim.title1">A lab report is a start.</T>
            <br />
            <span className="text-[#248179]"><T k="home.claim.title2">Not the whole story.</T></span>
          </h2>
          <p className="text-[16px] leading-[1.6] text-[#4a4a4a] max-w-[480px]">
            <T k="home.claim.lead">Brands may already invest in legitimate testing. Our role is to independently assess the evidence, explain its limits, and translate the result into something you can actually use.</T>
          </p>
          <QuestionList questions={QUESTIONS} />
          <Link href="/standard" className="self-start text-[14px] font-bold text-[#248179] hover:underline underline-offset-[3px]">
            <T k="home.claim.link">See how we assess evidence</T>
          </Link>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <ClaimCard />
      </Reveal>
    </section>
  );
}
