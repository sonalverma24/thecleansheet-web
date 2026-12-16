import CoverStack from "@/components/guides/CoverStack";

/* The first pages of the skin-type guides, fanned like the Little Labels cover so the two cards match. */
const page = (type: string) => ({ src: `/images/skin-guides/cover-${type}.webp`, width: 640, height: 1140 });

export default function SkinGuidesCover() {
  return (
    <CoverStack
      back={[page("dry"), page("combination")]}
      front={page("oily")}
      alt="First pages of the skin-type guides"
      width="w-[112px]"
      sizes="112px"
    />
  );
}
