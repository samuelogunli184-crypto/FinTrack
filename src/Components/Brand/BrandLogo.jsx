import "./BrandLogo.css";

const variants = {
  horizontal: ["/brand/logo-horizontal-light.svg", "/brand/logo-horizontal-dark.svg"],
  stacked: ["/brand/logo-stacked-light.svg", "/brand/logo-stacked-dark.svg"],
  icon: ["/brand/icon-light.svg", "/brand/icon-dark.svg"],
};

export default function BrandLogo({ variant = "horizontal", className = "", alt = "FinTrack" }) {
  const [light, dark] = variants[variant] || variants.horizontal;
  return (
    <span className={`fintrack-logo fintrack-logo-${variant} ${className}`.trim()}>
      <img className="fintrack-logo-light" src={light} alt={alt} />
      <img className="fintrack-logo-dark" src={dark} alt={alt} />
    </span>
  );
}
