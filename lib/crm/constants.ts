/**
 * CRM_STATUS — the only permitted values for the crm_status field.
 * The AI must leave this blank rather than invent a new value.
 */
export const CRM_STATUS = {
  GOOD_LEAD_FOLLOW_UP: "GOOD_LEAD_FOLLOW_UP",
  DID_NOT_CONNECT: "DID_NOT_CONNECT",
  BAD_LEAD: "BAD_LEAD",
  SALE_DONE: "SALE_DONE",
} as const;

export type CrmStatus = (typeof CRM_STATUS)[keyof typeof CRM_STATUS];

export const CRM_STATUS_VALUES = Object.values(CRM_STATUS) as [
  CrmStatus,
  ...CrmStatus[],
];

/**
 * DATA_SOURCE — the only permitted values for the data_source field.
 * Represents the marketing channel / campaign the lead came from.
 * The AI must leave this blank rather than invent a new value.
 */
export const DATA_SOURCE = {
  LEADS_ON_DEMAND: "leads_on_demand",
  MERIDIAN_TOWER: "meridian_tower",
  EDEN_PARK: "eden_park",
  VARAH_SWAMY: "varah_swamy",
  SARJAPUR_PLOTS: "sarjapur_plots",
} as const;

export type DataSource = (typeof DATA_SOURCE)[keyof typeof DATA_SOURCE];

export const DATA_SOURCE_VALUES = Object.values(DATA_SOURCE) as [
  DataSource,
  ...DataSource[],
];
