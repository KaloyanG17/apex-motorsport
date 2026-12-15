/**
 * Apex UI catalogue. Import from "@/components/ui" (or the individual file).
 * Server-safe modules and "use client" modules can be mixed freely from here.
 * See DESIGN.md for usage rules and /styleguide for live examples.
 */
export {
  ChampionshipBadge,
  FixtureBadge,
  ProvenanceNote,
  Tag,
  SectionHeader,
  Skeleton,
  EmptyState,
  ErrorState,
  UnavailableState,
} from "./primitives";
export { Button, buttonVariants, type ButtonProps } from "./button";
export { Card, CardHeader, CardTitle, CardBody, CardFooter, Panel } from "./card";
export { Input, Label, Field, fieldClass } from "./input";
export { Table, TableHead, TableBody, Tr, Th, Td, TeamBarCell } from "./table";
export { StatBlock, StatGrid } from "./stat-block";
export { PositionDelta } from "./position-delta";
export { LiveDot } from "./live-dot";
export { TyreBadge, normaliseCompound, type TyreCompound } from "./tyre-badge";
export { Kbd } from "./kbd";
export { Spinner } from "./spinner";
export { Separator } from "./separator";
export { ImageWithScrim } from "./image-with-scrim";
export { Avatar, initialsOf } from "./avatar";
export { Tooltip } from "./tooltip";
export { Chip, ChipGroup } from "./chip";
export { Tabs, TabList, Tab, TabPanel } from "./tabs";
export { SegmentedControl, type SegmentedOption } from "./segmented-control";
export { Dialog, Sheet } from "./dialog";
export { MultiSelect, Combobox, type SelectItem, type MultiSelectProps, type ComboboxProps, type ItemRenderState } from "./multi-select";
export { CountdownTimer } from "./countdown-timer";
