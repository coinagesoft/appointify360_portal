import Image from "next/image";

const clinicLogos = {
  "happy-morning": {
    src: "/clients/happy-morning.png",
    alt: "Happy Morning Piles Clinic logo",
    width: 1200,
    height: 1200,
  },
  gastroworld: {
    src: "/clients/gastroworld.webp",
    alt: "Gastroworld Clinic logo",
    width: 1708,
    height: 395,
  },
} as const;

export default function ClientBrandPanel({
  clinic,
  className = "",
}: {
  clinic: keyof typeof clinicLogos;
  className?: string;
}) {
  const logo = clinicLogos[clinic];

  return (
    <div className={`client-brand-panel client-brand-panel-${clinic} ${className}`}>
      <div className="client-brand-stage">
        <Image
          className={`client-brand-logo client-brand-logo-${clinic}`}
          src={logo.src}
          alt={logo.alt}
          width={logo.width}
          height={logo.height}
          sizes="(max-width: 640px) 80vw, (max-width: 980px) 60vw, 36vw"
        />
      </div>
    </div>
  );
}
