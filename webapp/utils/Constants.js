sap.ui.define([], function () {
    "use strict";

    return Object.freeze({
        APIS: {
            PROJECT: "Projects",
            CUSTOMER_VH: "CustomersVH",
            SUBMIT_ACTION: "submitProject(...)",
            APPROVE_ACTION: "approveProject(...)",
            REJECT_ACTION: "rejectProject(...)",
            CHANGE_PROJECT_ACTION: "getProjectForChange(...)",
            DOWNSELL_PROJECT_ACTION: "startDownsellFromCPVT(...)",
            DOWNLOAD_TEMPLATE: "downloadProjectTemplate(...)",
            UPLOAD_TEMPLATE: "uploadProjectFromExcel(...)",
            REQUEST_EMAIL: "sendProjectManagerRequestEmail(...)",
            CPI_RPI_VH: "CPIRPIIndicatorVH",
            CLOSURE_REASON_VH: "ClosureReasonVH"
        },
        DATA_SOURCES: {
            SF: "SF",
            EXCEL: "Excel",
            S4: "S4"
        },
        DATA_SOURCES_FORMAT: {
            SF: "Salesforce",
            VP: "Viewpoint"
        },
        ROUTES: {
            DASHBOARD: "Dashboard",
            DETAIL: "Detail",
            WIZARD: "Wizard",
            WORKPACKAGE: "Workpackage" // Added WP:Mahak 2026-04-28
        },
        ICON_TAB_KEYS: {
            HEADER: "header",
            WORK_PACKAGES: "workPackages",
            AUDIT_LOG: "auditLog",
            STAGED_PROJECTS: "stagedProjects",
            S4_PROJECTS: "S4Projects",
            AUDIT_LOG_PROJECTS: "auditLogProjects",
            UPLOAD_FILE: "uploadFile"
        },
        STATUSES: {
            NEW: { KEY: "PS01", DESC: "New" },
            DRAFT: { KEY: "PS02", DESC: "Draft" },
            SUBMITTED: { KEY: "PS03", DESC: "Submitted" },
            APPROVED: { KEY: "PS04", DESC: "Approved" },
            COMPLETED: { KEY: "PS05", DESC: "S4 Completed" },
            REJECTED: { KEY: "PS06", DESC: "Rejected" },
            CANCELLED: { KEY: "PS07", DESC: "Cancelled" }
        },
        TRANSACTION_TYPES: {
            NEW: { KEY: "New", DESC: "New" },
            UPSELL: { KEY: "Upsell_WP", DESC: "Upsell Service" },
            UPSELL_CDM: { KEY: "Upsell_CDM", DESC: "Upsell CDM" },
            DOWNSELL_WP: { KEY: "Downsell_WP", DESC: "Downsell Service" },
            DOWNSELL_PROJECT: { KEY: "Downsell_Project", DESC: "Downsell Project" },
            CHANGE: { KEY: "Change", DESC: "Change" }
        },
        CONTRACT_TYPES: {
            FIXED_PRICE: { KEY: "PS01", DESC: "Fixed Price" },
            TIME_EXPENSE: { KEY: "PS02", DESC: "Time and expenses" },
            PERIODIC_SRV: { KEY: "PS06", DESC: "Periodic service" },
            USAGE: { KEY: "PS07", DESC: "Usage based" }
        },
        CONTRACT_TYPES_LIST: [
            { KEY: "PS01", DESC: "Fixed Fee" },
            { KEY: "PS06", DESC: "Periodic" },
            { KEY: "PS02", DESC: "Time and Expense" },
            { KEY: "PS07", DESC: "Usage Based" }
        ],
        PROJECT_STAGES: {
            PLANNING: { KEY: "P001", DESC: "In Planning" },
            PREPARATION: { KEY: "P002", DESC: "Contract Preparation" },
            EXECUTION: { KEY: "P003", DESC: "In Execution" },
            COMPLETED: { KEY: "P004", DESC: "Completed" },
            CLOSED: { KEY: "P005", DESC: "Closed" }
        },
        EDIT_TRANSACTIONS: [
            { KEY: "Downsell", DESC: "Downsell" },
            { KEY: "Change", DESC: "Change" }
        ],
        PROPERTIES: {
            FIELD_DESC: "fieldNameDescription",
            NEW_VALUE: "newValue",
            OLD_VALUE: "oldValue",
            AMOUNT: "amount",
            SCALE_FROM: "scaleQuantityFrom",
            SCALE_TO: "scaleQuantityTo",
            BILLING_DUE_DATE: "billingDueDate"
        },
        CUSTOMER_APP: {
            OBJECT: "Customers",
            ACTION: "manage"
        },
        DEFAULTS: {
            DELIVERY_ORG: "CDM"
        },
        VALUE_STATE_ICONS: {
            ERROR: "sap-icon://error",
            WARNING: "sap-icon//alert",
            INFO: "sap-icon://information",
            SUCCESS: "sap-icon://sys-enter-2"
        },
        MODES: {
            CREATE: "create",
            CHANGE: "change"
        },
        BOOLEAN_SELECT: [{
            KEY: true,
            DESC: "Yes"
        }, {
            KEY: false,
            DESC: "No"
        }],
        PRICING_TYPES: {
            BASE: "BASE",
            STATIC: "STATIC",
            TIER: "TIERED",
            TE: "TIMEEXPENSES"
        },
        PAYLOAD_PROPERTIES: {
            DATE_FORMAT: ["startDate", "endDate", "subsequentBillingDate", "firstBillingDate", "firstPriceRefreshDate"]
        },
        HTTP_STATUS_CODES: {
            ERROR: 400
        },
        VH_CONFIG: {
            PROJECT_MANAGER: {
                title: "Project Manager",
                entitySet: "/ResourceVH",
                displayID: true,
                key: "ID"
            },
            PROJECT_PARTNER: {
                title: "Project Partner",
                entitySet: "/ResourceVH",
                displayID: true,
                key: "ID"
            }
        },
        PROCESSING_STATUSES: {
            OPEN: {
                KEY: "A",
                DESC: "Open"
            },
            INVOICED: {
                KEY: "C",
                DESC: "Invoiced"
            },
            BILLING_REQUESTED: {
                KEY: "E",
                DESC: "Billing Requested"
            }
        },
        BILLING_FREQ: {
            ONE_OFF: "One-off",
            MONTHLY: "Monthly",
            QUARTERLY: "Quarterly",
            ANNUALLY: "Annually"
        },
        BILLING_FREQUENCY: [
            { KEY: "One-off", DESC: "One-off" },
            { KEY: "Monthly", DESC: "Monthly" },
            { KEY: "Quarterly", DESC: "Quarterly" },
            { KEY: "Annually", DESC: "Annually" }
        ],
        DISBURSEMENT_PRODUCT: {
            KEY: "DISB0001PTE",
            DESC: "DISBURSEMENT"
        }
    });
});
