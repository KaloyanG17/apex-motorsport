/** Primary sections. `scoped` sections receive the global `?c=` championship scope on their nav links. */
export interface NavSection {
  href: string;
  label: string;
  /** keyboard-hint / compact label for tight layouts */
  short?: string;
  scoped: boolean;
  /** remember and restore this section's own query params (filters) when navigating back via the nav */
  rememberQuery?: boolean;
}

export const NAV_SECTIONS: readonly NavSection[] = [
  { href: "/", label: "Home", scoped: true },
  { href: "/news", label: "News", scoped: true, rememberQuery: true },
  { href: "/drivers", label: "Drivers", scoped: true, rememberQuery: true },
  { href: "/teams", label: "Teams", scoped: true, rememberQuery: true },
  { href: "/races", label: "Races", scoped: true, rememberQuery: true },
  { href: "/championships", label: "Championships", short: "Champs", scoped: true, rememberQuery: true },
  { href: "/live", label: "Live", scoped: false },
  { href: "/experience", label: "3D Experience", short: "3D", scoped: true },
] as const;

export function isActiveSection(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function sectionFor(pathname: string): NavSection | undefined {
  return NAV_SECTIONS.find((s) => s.href !== "/" && s.href === pathname);
}
