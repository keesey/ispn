// Shared design system for the ISPN sites.
// Components come from here. Panda's css(), cx() and the recipes (button, card, container,
// note, prose) come from "@ispn/ui/css" and "@ispn/ui/recipes", which `panda lib` generates.
export { CladeMark, PhyloCodeLogo, RegNumMark } from "./Logo";
export { NotFound } from "./NotFound";
export { REGNUM_MARK, regNumMarkSvg } from "./regnumMark";
export { SiteFooter, type SiteFooterProps } from "./SiteFooter";
export { SiteHeader, type LinkComponent, type LinkProps, type SiteHeaderProps } from "./SiteHeader";
export {
  hrefFrom,
  navItemForPath,
  navs,
  sites,
  SUPPORT_EMAIL,
  type NavItem,
  type NavKey,
  type Site,
  type SiteKey,
} from "./sites";
