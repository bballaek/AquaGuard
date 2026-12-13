import type { ReactNode } from "react";

/** 16px icons in the text colour, mostly line drawings. Decorative: the control around one carries the name. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
    >
      {children}
    </svg>
  );
}

export function PlusIcon() {
  return (
    <Icon>
      <path d="M8 3v10M3 8h10" />
    </Icon>
  );
}

export function RefreshIcon() {
  return (
    <Icon>
      <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M12.5 1.8v2.6H9.9" />
    </Icon>
  );
}

export function ChevronLeftIcon() {
  return (
    <Icon>
      <path d="M10 3.5 5.5 8l4.5 4.5" />
    </Icon>
  );
}

export function ChevronRightIcon() {
  return (
    <Icon>
      <path d="M6 3.5 10.5 8 6 12.5" />
    </Icon>
  );
}

export function SearchIcon() {
  return (
    <Icon>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </Icon>
  );
}

function FilledIcon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

export function TrashIcon() {
  return (
    <FilledIcon>
      <path clipRule="evenodd" d="M7.86847 5H3.25C2.83579 5 2.5 5.33579 2.5 5.75C2.5 6.16421 2.83579 6.5 3.25 6.5H3.99997C3.99999 6.5174 4.00061 6.53492 4.00184 6.55253L4.90696 19.4426C5.00811 20.8831 6.20617 22 7.6502 22H16.3498C17.7938 22 18.9919 20.8831 19.093 19.4426L19.9982 6.55253C19.9994 6.53492 20 6.5174 20 6.5H20.75C21.1642 6.5 21.5 6.16421 21.5 5.75C21.5 5.33579 21.1642 5 20.75 5H16.1315C15.6816 3.13507 14.003 1.75 12 1.75C9.99701 1.75 8.31844 3.13507 7.86847 5ZM9.43728 5H14.5627C14.1628 3.97583 13.1658 3.25 12 3.25C10.8342 3.25 9.83724 3.97583 9.43728 5ZM10 9.75C10.4142 9.75 10.75 10.0858 10.75 10.5V16.25C10.75 16.6642 10.4142 17 10 17C9.58579 17 9.25 16.6642 9.25 16.25V10.5C9.25 10.0858 9.58579 9.75 10 9.75ZM14 9.75C14.4142 9.75 14.75 10.0858 14.75 10.5V16.25C14.75 16.6642 14.4142 17 14 17C13.5858 17 13.25 16.6642 13.25 16.25V10.5C13.25 10.0858 13.5858 9.75 14 9.75Z" fillRule="evenodd" />
    </FilledIcon>
  );
}

export function SlidersIcon() {
  return (
    <Icon>
      <path d="M2.5 5h6M12 5h1.5M2.5 11H4M7.5 11h6" />
      <circle cx="10.25" cy="5" r="1.75" />
      <circle cx="5.75" cy="11" r="1.75" />
    </Icon>
  );
}

export function OfflineIcon() {
  return (
    <FilledIcon>
      <path d="M21.662 18.4799C22.4913 17.6059 23 16.4249 23 15.125C23 12.639 21.1392 10.5876 18.7344 10.2877C18.4969 6.77542 15.5726 4 12 4C10.6299 4 9.35546 4.40813 8.29137 5.10924L21.662 18.4799Z" />
      <path d="M3.53033 2.46967C3.23744 2.17678 2.76256 2.17678 2.46967 2.46967C2.17678 2.76256 2.17678 3.23744 2.46967 3.53033L6.21274 7.2734C6.04938 7.54487 5.90452 7.82886 5.77995 8.12363C3.05101 8.68762 1 11.1034 1 13.9994C1 17.3131 3.68629 19.9994 7 19.9994H18.125C18.3816 19.9994 18.6339 19.9795 18.8804 19.9411L20.4697 21.5303C20.7626 21.8232 21.2374 21.8232 21.5303 21.5303C21.8232 21.2374 21.8232 20.7626 21.5303 20.4697L19.6759 18.6152C19.6699 18.6088 19.6639 18.6026 19.6577 18.5964L7.70871 6.6474C7.70254 6.64124 7.69628 6.63519 7.68992 6.62926L3.53033 2.46967Z" />
    </FilledIcon>
  );
}

export function SyncIcon() {
  return (
    <FilledIcon>
      <path d="M19 3C19.4142 3 19.75 3.33579 19.75 3.75V5.5H20.25C21.2165 5.5 22 6.2835 22 7.25V10.25C22 12.3211 20.3211 14 18.25 14H17.75V17.25C17.75 18.7688 16.5188 20 15 20H5.75C4.23122 20 3 18.7688 3 17.25V14.75C3 14.3358 3.33579 14 3.75 14H4C5.10457 14 6 13.1046 6 12C6 10.8954 5.10457 10 4 10H3.75C3.33579 10 3 9.66421 3 9.25V6.75C3 5.23122 4.23122 4 5.75 4H9.25C9.66421 4 10 4.33579 10 4.75C10 5.16421 9.66421 5.5 9.25 5.5H5.75C5.05964 5.5 4.5 6.05964 4.5 6.75V8.53516C6.19617 8.77775 7.5 10.2367 7.5 12C7.5 13.7632 6.1961 15.2212 4.5 15.4639V17.25C4.5 17.9404 5.05964 18.5 5.75 18.5H15C15.6904 18.5 16.25 17.9404 16.25 17.25V14H15.75C13.6789 14 12 12.3211 12 10.25V7.25C12 6.2835 12.7835 5.5 13.75 5.5H14.25V3.75C14.25 3.33579 14.5858 3 15 3C15.4142 3 15.75 3.33579 15.75 3.75V5.5H18.25V3.75C18.25 3.33579 18.5858 3 19 3Z" />
    </FilledIcon>
  );
}

export function LimitIcon() {
  return (
    <FilledIcon>
      <path d="M12 2C17.5229 2.00001 22 6.47716 22 12C22 15.1747 20.5199 18.0043 18.2148 19.835C17.8905 20.0926 17.4187 20.0382 17.1611 19.7139C16.9036 19.3895 16.9569 18.9178 17.2812 18.6602C19.2435 17.1018 20.5 14.698 20.5 12C20.5 7.30558 16.6945 3.50001 12 3.5C7.3056 3.5 3.50001 7.30558 3.5 12C3.5 14.698 4.75646 17.1018 6.71875 18.6602C7.04308 18.9178 7.09645 19.3895 6.83887 19.7139C6.58127 20.0382 6.10952 20.0925 5.78516 19.835C3.48015 18.0043 2 15.1747 2 12C2.00001 6.47716 6.47717 2 12 2Z" />
      <path d="M10.7139 11.4668C11.56 10.7571 12.8213 10.8678 13.5312 11.7139C14.6721 13.0736 15.3651 15.4672 15.6709 16.7412C15.7612 17.1174 15.4017 17.4189 15.0469 17.2646C13.8452 16.7423 11.6077 15.6439 10.4668 14.2842C9.75713 13.438 9.86784 12.1767 10.7139 11.4668Z" />
    </FilledIcon>
  );
}

export function ErrorIcon() {
  return (
    <FilledIcon>
      <path clipRule="evenodd" d="M9.63618 3.25763C10.7021 1.46491 13.2977 1.4649 14.3636 3.25763L21.8476 15.8443C22.9376 17.6774 21.6165 19.9998 19.4839 19.9998H4.51593C2.38326 19.9998 1.06225 17.6774 2.15221 15.8443L9.63618 3.25763ZM12 7.99976C12.4142 7.99976 12.75 8.33554 12.75 8.74976V12.7498C12.75 13.164 12.4142 13.4998 12 13.4998C11.5858 13.4998 11.25 13.164 11.25 12.7498V8.74976C11.25 8.33554 11.5858 7.99976 12 7.99976ZM13 15.4998C13 16.052 12.5523 16.4998 12 16.4998C11.4477 16.4998 11 16.052 11 15.4998C11 14.9475 11.4477 14.4998 12 14.4998C12.5523 14.4998 13 14.9475 13 15.4998Z" fillRule="evenodd" />
    </FilledIcon>
  );
}

export function CircleCheckIcon() {
  return (
    <FilledIcon>
      <path
        clipRule="evenodd"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm5.03 7.78a1.1 1.1 0 0 0-1.56-1.56L10.5 13.19l-1.97-1.97a1.1 1.1 0 0 0-1.56 1.56l2.75 2.75a1.1 1.1 0 0 0 1.56 0l5.75-5.75Z"
        fillRule="evenodd"
      />
    </FilledIcon>
  );
}

export function CircleXIcon() {
  return (
    <FilledIcon>
      <path
        clipRule="evenodd"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM9.78 8.22a1.1 1.1 0 0 0-1.56 1.56L10.44 12l-2.22 2.22a1.1 1.1 0 0 0 1.56 1.56L12 13.56l2.22 2.22a1.1 1.1 0 0 0 1.56-1.56L13.56 12l2.22-2.22a1.1 1.1 0 0 0-1.56-1.56L12 10.44 9.78 8.22Z"
        fillRule="evenodd"
      />
    </FilledIcon>
  );
}

export function CircleMinusIcon() {
  return (
    <FilledIcon>
      <path
        clipRule="evenodd"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8 10.9a1.1 1.1 0 0 0 0 2.2h8a1.1 1.1 0 0 0 0-2.2H8Z"
        fillRule="evenodd"
      />
    </FilledIcon>
  );
}

export function GridIcon() {
  return (
    <FilledIcon>
      <rect height="8" rx="2" width="8" x="3" y="3" />
      <rect height="8" rx="2" width="8" x="13" y="3" />
      <rect height="8" rx="2" width="8" x="3" y="13" />
      <rect height="8" rx="2" width="8" x="13" y="13" />
    </FilledIcon>
  );
}

export function ChipIcon() {
  return (
    <FilledIcon>
      <rect height="14" rx="3" width="14" x="5" y="5" />
      <path d="M8 2h2v3H8zM14 2h2v3h-2zM8 19h2v3H8zM14 19h2v3h-2zM2 8h3v2H2zM2 14h3v2H2zM19 8h3v2h-3zM19 14h3v2h-3z" />
    </FilledIcon>
  );
}

export function ClockIcon() {
  return (
    <FilledIcon>
      <path
        clipRule="evenodd"
        d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5a1 1 0 1 0-2 0v5c0 .27.1.52.3.7l3 3a1 1 0 0 0 1.4-1.4L13 11.59V7Z"
        fillRule="evenodd"
      />
    </FilledIcon>
  );
}

export function SunIcon() {
  return (
    <FilledIcon>
      <path d="M12 20C12.4142 20 12.75 20.3358 12.75 20.75V23.25C12.75 23.6642 12.4142 24 12 24C11.5858 24 11.25 23.6642 11.25 23.25V20.75C11.25 20.3358 11.5858 20 12 20Z" />
      <path d="M5.28223 17.6572C5.57512 17.3643 6.04988 17.3643 6.34277 17.6572C6.63567 17.9501 6.63567 18.4249 6.34277 18.7178L4.5752 20.4854C4.28229 20.7781 3.8075 20.7782 3.51465 20.4854C3.2218 20.1925 3.22189 19.7177 3.51465 19.4248L5.28223 17.6572Z" />
      <path d="M17.6572 17.6572C17.9501 17.3643 18.4249 17.3643 18.7178 17.6572L20.4854 19.4248C20.7781 19.7177 20.7782 20.1925 20.4854 20.4854C20.1925 20.7782 19.7177 20.7781 19.4248 20.4854L17.6572 18.7178C17.3643 18.4249 17.3643 17.9501 17.6572 17.6572Z" />
      <path d="M7.75781 7.75781C10.101 5.41467 13.899 5.41467 16.2422 7.75781C18.5853 10.101 18.5853 13.899 16.2422 16.2422C13.899 18.5853 10.101 18.5853 7.75781 16.2422C5.41467 13.899 5.41467 10.101 7.75781 7.75781Z" />
      <path d="M3.25 11.25C3.66421 11.25 3.99999 11.5858 4 12C4 12.4142 3.66421 12.75 3.25 12.75H0.75C0.335786 12.75 0 12.4142 0 12C5.66941e-06 11.5858 0.33579 11.25 0.75 11.25H3.25Z" />
      <path d="M23.25 11.25C23.6642 11.25 24 11.5858 24 12C24 12.4142 23.6642 12.75 23.25 12.75H20.75C20.3358 12.75 20 12.4142 20 12C20 11.5858 20.3358 11.25 20.75 11.25H23.25Z" />
      <path d="M3.51465 3.51465C3.8075 3.2218 4.28229 3.22188 4.5752 3.51465L6.34277 5.28223C6.63567 5.57512 6.63567 6.04988 6.34277 6.34277C6.04988 6.63567 5.57512 6.63567 5.28223 6.34277L3.51465 4.5752C3.22188 4.28229 3.2218 3.8075 3.51465 3.51465Z" />
      <path d="M19.4248 3.51465C19.7177 3.22189 20.1925 3.22181 20.4854 3.51465C20.7782 3.8075 20.7781 4.28229 20.4854 4.5752L18.7178 6.34277C18.4249 6.63567 17.9501 6.63567 17.6572 6.34277C17.3643 6.04988 17.3643 5.57512 17.6572 5.28223L19.4248 3.51465Z" />
      <path d="M12 0C12.4142 0 12.75 0.335786 12.75 0.75V3.25C12.75 3.66421 12.4142 4 12 4C11.5858 4 11.25 3.66421 11.25 3.25V0.75C11.25 0.335786 11.5858 0 12 0Z" />
    </FilledIcon>
  );
}

export function MoonIcon() {
  return (
    <FilledIcon>
      <path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 11.9319 21.9993 11.8639 21.998 11.7962C21.9924 11.5186 21.834 11.2669 21.5862 11.1417C21.3384 11.0166 21.0418 11.0385 20.8151 11.1988C19.8784 11.861 18.7358 12.25 17.5 12.25C14.3244 12.25 11.75 9.67564 11.75 6.5C11.75 5.26425 12.139 4.12157 12.8012 3.18485C12.9615 2.95819 12.9834 2.66155 12.8583 2.41377C12.7331 2.16599 12.4814 2.0076 12.2038 2.00204C12.136 2.00068 12.0681 2 12 2Z" />
    </FilledIcon>
  );
}

export function SystemIcon() {
  return (
    <FilledIcon>
      <path d="M12 8C14.2091 8 16 9.79086 16 12C16 14.2091 14.2091 16 12 16V8Z" />
      <path clipRule="evenodd" d="M12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2ZM12 8C9.79086 8 8 9.79086 8 12C8 14.2091 9.79086 16 12 16V20.5C16.6944 20.5 20.5 16.6944 20.5 12C20.5 7.30558 16.6944 3.5 12 3.5V8Z" fillRule="evenodd" />
    </FilledIcon>
  );
}

export function DropletIcon() {
  return (
    <FilledIcon>
      <path d="M12 2c.3 0 .58.13.77.36C14.9 4.9 19.5 10.8 19.5 14.5a7.5 7.5 0 0 1-15 0c0-3.7 4.6-9.6 6.73-12.14A1 1 0 0 1 12 2Z" />
    </FilledIcon>
  );
}

export function InfoIcon() {
  return (
    <FilledIcon>
      <path clipRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4.9a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM11 11a1 1 0 1 1 2 0v5.5a1 1 0 1 1-2 0V11Z" fillRule="evenodd" />
    </FilledIcon>
  );
}

export function BellIcon() {
  return (
    <FilledIcon>
      <path d="M12 2a6.5 6.5 0 0 0-6.5 6.5c0 3.2-.8 5-1.6 6.2-.7 1 0 2.3 1.2 2.3h13.8c1.2 0 1.9-1.3 1.2-2.3-.8-1.2-1.6-3-1.6-6.2A6.5 6.5 0 0 0 12 2ZM9.2 18.5a2.9 2.9 0 0 0 5.6 0H9.2Z" />
    </FilledIcon>
  );
}

export function MoreIcon() {
  return (
    <FilledIcon>
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </FilledIcon>
  );
}

export function PencilIcon() {
  return (
    <Icon>
      <path d="m10.5 3 2.5 2.5-7.5 7.5H3v-2.500L10.500 3Z" />
    </Icon>
  );
}

export function ArrowUpIcon() {
  return (
    <Icon>
      <path d="M8 13V3.500M4 7l4-4 4 4" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path d="m4 4 8 8M12 4l-8 8" />
    </Icon>
  );
}

export function MinusIcon() {
  return (
    <Icon>
      <path d="M3 8h10" />
    </Icon>
  );
}

export function CalendarIcon() {
  return (
    <Icon>
      <rect height="10.5" rx="2" width="11" x="2.5" y="3" />
      <path d="M2.5 6.5h11M5.500 1.500v3M10.500 1.500v3" />
    </Icon>
  );
}

export function CheckIcon() {
  return (
    <Icon>
      <path d="m3 8.5 3.5 3.5L13 4.5" />
    </Icon>
  );
}

const SIDEBAR_LEFT = "M6.91957 3H%s V21L6.91955 21C6.3854 21 5.93956 21 5.57533 20.9703C5.19545 20.9392 4.83879 20.8721 4.50153 20.7003C3.98408 20.4366 3.56339 20.0159 3.29973 19.4985C3.12789 19.1612 3.06078 18.8046 3.02974 18.4247C2.99998 18.0604 2.99999 17.6146 3 17.0804V6.91957C2.99999 6.38542 2.99998 5.93956 3.02974 5.57533C3.06078 5.19545 3.12789 4.83879 3.29973 4.50153C3.56339 3.98408 3.98408 3.56338 4.50153 3.29973C4.83879 3.12789 5.19545 3.06078 5.57533 3.02974C5.93956 2.99998 6.38542 2.99999 6.91957 3Z";
const SIDEBAR_RIGHT = "M%s 21L17.0805 21C17.6146 21 18.0604 21 18.4247 20.9703C18.8046 20.9392 19.1612 20.8721 19.4985 20.7003C20.0159 20.4366 20.4366 20.0159 20.7003 19.4985C20.8721 19.1612 20.9392 18.8046 20.9703 18.4247C21 18.0604 21 17.6146 21 17.0805V6.91955C21 6.3854 21 5.93956 20.9703 5.57533C20.9392 5.19545 20.8721 4.83879 20.7003 4.50153C20.4366 3.98408 20.0159 3.56338 19.4985 3.29973C19.1612 3.12789 18.8046 3.06078 18.4247 3.02974C18.0604 2.99998 17.6146 2.99999 17.0804 3H%s V21Z";

/** A window with its left panel filled: `wide` is the open sidebar, otherwise the rail. */
export function SidebarIcon({ wide = false }: { wide?: boolean }) {
  const split = wide ? 13.5 : 9;
  const gap = wide ? 15 : 10.5;
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d={SIDEBAR_LEFT.replace("%s", String(split))} />
      <path d={SIDEBAR_RIGHT.replace("%s", String(gap)).replace("%s", String(gap))} />
    </svg>
  );
}

export function ChevronDownIcon() {
  return (
    <Icon>
      <path d="M3.5 6 8 10.5 12.5 6" />
    </Icon>
  );
}

export function EyeIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path
        clipRule="evenodd"
        d="M12 4C15.9517 3.99997 19.7906 6.27233 22.3567 10.5831C22.8762 11.4558 22.8762 12.5441 22.3567 13.4168C19.7906 17.7276 15.9517 20 12 20C8.04829 20 4.20943 17.7277 1.64329 13.4169C1.12379 12.5442 1.12379 11.4559 1.64329 10.5832C4.20943 6.27243 8.04828 4.00003 12 4ZM8.5 12C8.5 10.067 10.067 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12Z"
        fillRule="evenodd"
      />
    </svg>
  );
}

export function EyeOffIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path
        clipRule="evenodd"
        d="M2.29289 2.29289C2.68342 1.90237 3.31658 1.90237 3.70711 2.29289L7.34782 5.93361L7.35069 5.93647L18.064 16.6498L18.0666 16.6524L21.7071 20.2929C22.0976 20.6834 22.0976 21.3166 21.7071 21.7071C21.3166 22.0976 20.6834 22.0976 20.2929 21.7071L17.2031 18.6173C14.684 20.0218 11.8704 20.3633 9.19337 19.6109C6.27083 18.7896 3.59188 16.6896 1.6441 13.4181C1.12514 12.5464 1.12292 11.4581 1.64298 10.5844C2.63082 8.92468 3.8063 7.56632 5.10844 6.52265L2.29289 3.70711C1.90237 3.31658 1.90237 2.68342 2.29289 2.29289ZM8.00024 12.0002C8.00024 11.2588 8.20253 10.5639 8.5542 9.96842L10.0678 11.482C10.0237 11.6472 10.0002 11.8209 10.0002 12.0002C10.0002 13.1048 10.8957 14.0002 12.0002 14.0002C12.1796 14.0002 12.3532 13.9768 12.5184 13.9326L14.0321 15.4463C13.4366 15.7979 12.7416 16.0002 12.0002 16.0002C9.79111 16.0002 8.00024 14.2094 8.00024 12.0002Z"
        fillRule="evenodd"
      />
      <path d="M22.3562 13.4168C21.7539 14.4285 21.0816 15.3279 20.3541 16.112L8.76172 4.51959C9.81578 4.17487 10.9033 4.00001 11.9995 4C15.9512 3.99997 19.79 6.27233 22.3562 10.5831C22.8757 11.4558 22.8757 12.5441 22.3562 13.4168Z" />
    </svg>
  );
}

export function UploadIcon() {
  return (
    <Icon>
      <path d="M8 10.5v-8M4.500 6 8 2.500 11.500 6M2.500 10.500v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" />
    </Icon>
  );
}

export function FileIcon() {
  return (
    <Icon>
      <path d="M9 1.8H4.500a1 1 0 0 0-1 1v10.400a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5.300L9 1.800ZM9 1.8v3.5h3.5" />
    </Icon>
  );
}

export function PlayIcon() {
  return (
    <Icon>
      <path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7-4.6a.6.6 0 0 0 0-1l-7-4.600a.6.6 0 0 0-.9.5Z" fill="currentColor" />
    </Icon>
  );
}

export function PauseIcon() {
  return (
    <Icon>
      <path d="M5.5 3.5v9M10.500 3.500v9" strokeWidth="2.5" />
    </Icon>
  );
}

export function FullscreenIcon() {
  return (
    <Icon>
      <path d="M2.5 6V3.500a1 1 0 0 1 1-1H6M10 2.500h2.500a1 1 0 0 1 1 1V6M13.500 10v2.500a1 1 0 0 1-1 1H10M6 13.500H3.500a1 1 0 0 1-1-1V10" />
    </Icon>
  );
}

export function ChevronsUpDownIcon() {
  return (
    <Icon>
      <path d="M5 6 8 3l3 3M5 10l3 3 3-3" />
    </Icon>
  );
}

/** Three broad round blades on narrow necks round an open hub, on a 100-unit grid. */
export function FanIcon() {
  return (
    <FilledIcon>
      <g transform="translate(12 12) scale(0.245)">
        {[-30, 90, 210].map((turn) => (
          <path d="M-3.5-9C-5-19-22-21-22-34C-22-45-8-48 4-47C18-45.5 24-37 20-28C16-20 6-19 3.5-9Z" key={turn} transform={`rotate(${turn})`} />
        ))}
        {/* The inner circle runs the other way, which leaves it open. */}
        <path d="M0-12A12 12 0 1 1 0 12A12 12 0 1 1 0-12ZM0-5A5 5 0 1 0 0 5A5 5 0 1 0 0-5Z" />
      </g>
    </FilledIcon>
  );
}

export function BoltIcon() {
  return (
    <FilledIcon>
      <path d="M13.2 2.3a.8.8 0 0 1 1.4.65L13.4 9.5h5.1a1 1 0 0 1 .78 1.63l-8.48 10.57a.8.8 0 0 1-1.4-.65l1.2-6.55H5.5a1 1 0 0 1-.78-1.63z" />
    </FilledIcon>
  );
}

export function BulbIcon() {
  return (
    <FilledIcon>
      <g transform="translate(12 8) scale(0.21)">
        <path d="M-15 40Q-17.5 40-17.5 37V29C-17.5 22-23 20-24.5 17A30 30 0 1 1 24.5 17C23 20 17.5 22 17.5 29V37Q17.5 40 15 40ZM-12 43H12Q15 45.5 12 48Q15 50.5 12 53Q15 55.5 12 58L8 62H-8L-12 58Q-15 55.5-12 53Q-15 50.5-12 48Q-15 45.5-12 43ZM-5 64H5Q4 68 0 68T-5 64Z" />
      </g>
    </FilledIcon>
  );
}

/** Thin line icons for the buttons of a device's remote. */
function RemoteIcon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  );
}

export function PowerIcon() {
  return <RemoteIcon d="M12 3v8M7.5 5.2a8.5 8.5 0 1 0 9 0" />;
}

export function StopIcon() {
  return <RemoteIcon d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9h6v6H9z" />;
}

export function MuteIcon() {
  return <RemoteIcon d="M6 9h2.5L14 4.5v15L8.5 15H6zM5 3l14 18" />;
}

export function SwingHorizontalIcon() {
  return <RemoteIcon d="M8 4l-2 8M12 4v8M16 4l2 8M3.5 17q8.5 4 17 0M6.5 15.8l-3 1.200 1.600 2.800M17.500 15.800l3 1.200-1.600 2.800" />;
}

export function SwingVerticalIcon() {
  return <RemoteIcon d="M3 8l9-2.500M3 12h9M3 16l9 2.500M18 4q4 8 0 16M15.800 6.500L18 4l2.800 1.800M15.800 17.500L18 20l2.800-1.800" />;
}

export function WindIcon() {
  return <RemoteIcon d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />;
}

export function LeafIcon() {
  return <RemoteIcon d="M20 4C10 4 5 8 5 14a5 5 0 0 0 5 5c7 0 10-7 10-15ZM4 21c2-5 6-8 11-11" />;
}

export function TimerIcon() {
  return <RemoteIcon d="M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9v4l2.5 1.5M10 2h4" />;
}

export function SnowIcon() {
  return <RemoteIcon d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 6.500l2.500-2M9.500 19.500l2.500-2 2.500 2" />;
}

/** Each widget shape drawn as its outline, with a picture block and lines of text. */
const SHAPE_DRAWINGS = {
  square: { frame: { x: 5, y: 5, width: 14, height: 14 }, block: { x: 8, y: 8, width: 3.5, height: 3.5 }, lines: "M8.5 15.5h5" },
  wide: { frame: { x: 2, y: 6, width: 20, height: 12 }, block: { x: 5, y: 9, width: 3.5, height: 3.5 }, lines: "M5.5 15h10" },
  tall: { frame: { x: 6, y: 2, width: 12, height: 20 }, block: { x: 9, y: 5, width: 3.5, height: 3.5 }, lines: "M9.5 15h5M9.5 18.5h5" },
  card: { frame: { x: 2, y: 2, width: 20, height: 20 }, block: { x: 5.5, y: 5.5, width: 4.5, height: 4.5 }, lines: "M6 14h12M6 17.5h12" },
};

export function ShapeIcon({ shape }: { shape: keyof typeof SHAPE_DRAWINGS }) {
  const { block, frame, lines } = SHAPE_DRAWINGS[shape];
  return (
    <svg aria-hidden="true" className="size-7 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" viewBox="0 0 24 24">
      <rect rx="4" {...frame} />
      <rect fill="currentColor" rx="1" stroke="none" {...block} />
      <path d={lines} />
    </svg>
  );
}

export function UserIcon() {
  return (
    <Icon>
      <circle cx="8" cy="5.5" r="2.5" />
      <path d="M3 13.5c.6-2.3 2.5-3.5 5-3.5s4.4 1.2 5 3.5" />
    </Icon>
  );
}

export function ChangelogIcon() {
  return (
    <Icon>
      <path d="M4 2.5h6l2.5 2.5v8.5H4z" />
      <path d="M6.5 8h3.5M6.5 10.5h3.5" />
    </Icon>
  );
}

export function SupportIcon() {
  return (
    <Icon>
      <circle cx="8" cy="8" r="5.5" />
      <circle cx="8" cy="8" r="2" />
      <path d="M4.1 4.1l2.5 2.5M9.4 9.4l2.5 2.5M11.9 4.1L9.4 6.6M6.6 9.4l-2.5 2.5" />
    </Icon>
  );
}

export function SignOutIcon() {
  return (
    <Icon>
      <path d="M6.5 2.5h-3v11h3" />
      <path d="M6 8h7M10.5 5.5 13 8l-2.5 2.5" />
    </Icon>
  );
}
