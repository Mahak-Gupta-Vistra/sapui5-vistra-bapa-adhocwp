/**
 * This file uses SheetJS Community Edition (https://sheetjs.com)
 * 
 * Copyright (C) 2012-present SheetJS LLC
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * 
 *     http://www.apache.org/licenses/LICENSE-2.0
 * 
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
sap.ui.define([
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (MessageToast, MessageBox) {
    "use strict";
    /* global XLSX */
    // XLSX is loaded globally from index.html to avoid CSP issues
    return {
        /**
         * Fires on upload
         * @param {sap.ui.base.Event} oEvent The upload event
         */
        onUpload(oEvent) {
            this._oViewModel.setProperty("/pageBusy", true);
            this._onRequestUpload(oEvent.getParameter("files")[0]);
        },
        /**
         * Reads an Excel file, formats its data, and uploads it to the server.
         * @param {File} oFile The Excel file to process
         */
        _onRequestUpload(oFile) {
            try {
                let oExcelData = {};
                const oReader = new FileReader();
                oReader.onload = (e) => {
                    const oData = e.target.result;
                    const oWorkbook = XLSX.read(oData, { type: "binary" });
                    oWorkbook.SheetNames.forEach((sSheetName) => {
                        const oSheetData = XLSX.utils.sheet_to_row_object_array(oWorkbook.Sheets[sSheetName]);
                        const oCleanedSheetData = oSheetData.map(oItem => {
                            const oCleanItem = {};
                            Object.keys(oItem).forEach(sKey => {
                                const oCleanKey = sKey
                                    .trim()
                                    .replace(/\s+/g, "")
                                    .replace(/[()]/g, "")
                                    .replace(/[^a-zA-Z0-9_]/g, "")
                                    .replace(/^./, c => c.toLowerCase());
                                if (this.constants.PAYLOAD_PROPERTIES.DATE_FORMAT.includes(oCleanKey)) {
                                    oCleanItem[oCleanKey] = this.formatter.formatDatePayload(oItem[sKey]);
                                } else {
                                    oCleanItem[oCleanKey] = oItem[sKey];
                                }
                            });
                            return oCleanItem;
                        });
                        oExcelData[sSheetName] = oCleanedSheetData;
                    });
                    const aProjects = oExcelData.PROJECT.slice(2) || [];
                    const aWorkPackage = oExcelData.WORKPACKAGE.slice(2) || [];
                    const aResources = oExcelData.WORKPACKAGERESOURCES.slice(2) || [];
                    const aPricingCondition = oExcelData.WORKPACKAGETIEREDUSAGEBASED.slice(2) || [];
                    const iMaxLength = Math.max(aProjects.length);
                    const uploadData = Array.from({ length: iMaxLength }, (_, iIndex) => {
                        const oProj = aProjects[iIndex] || {};
                        return this._constructPayload(oProj, aWorkPackage, aResources, aPricingCondition);
                    });
                    const oPromise = this.executeAction({ uploadData }, this.constants.APIS.UPLOAD_TEMPLATE);
                    oPromise.then(oRes => {
                        this._oViewModel.setProperty("/pageBusy", false);
                        const aResponse = oRes.value.map(oItem => ({
                            errorMessage: Array.isArray(oItem.errorMessage) && oItem.errorMessage.length
                                ? oItem.errorMessage.join("\n") : ""
                        }));
                        const oMergedData = uploadData.map((oItem, iIndex) => {
                            const oErrorData = aResponse[iIndex] || {};
                            return {
                                ...oItem,
                                errorMessage: Array.isArray(oErrorData.errorMessage) ? oErrorData.errorMessage.join("\n") : (oErrorData.errorMessage || "")
                            };
                        });
                        this._oViewModel.setProperty("/excelUpload", oMergedData);
                        const bHasErrors = aResponse.some(oItem => oItem.errorMessage && oItem.errorMessage.trim() !== "");
                        if (bHasErrors) {
                            MessageBox.error(this.getResourceBundle().getText("UPLOAD_FAILED_MSG"));
                        } else {
                            MessageToast.show(this.getResourceBundle().getText("UPLOAD_SUCCESS_MSG"));
                        }
                    });
                    oPromise.catch(oError => {
                        this._oViewModel.setProperty("/excelUpload", uploadData);
                        this._oViewModel.setProperty("/pageBusy", false);
                        MessageBox.error(this.getResourceBundle().getText("UPLOAD_FAILED_MSG"));
                    });
                };
                oReader.readAsArrayBuffer(oFile);
            } catch (oError) {
                this._handleError(oError);
            }
        },
        /**
         * Converts a value to a boolean. Only "true" (case-insensitive) returns true.
         * @param {*} value The value to convert
         * @returns {boolean} Boolean representation of the value
         */
        _parseBoolean(value) {
            if (value === undefined || value === null) { return false; }
            return String(value).toLowerCase() === "yes";
        },
        /**
         * Converts a value to a string.
         * Returns an empty string for null, undefined, or empty values.
         * @param {*} sProperty - Value to convert
         * @returns {string} String representation or empty string
         */
        _convertToString(sProperty, isPercentFormat = false) {
            return (!sProperty || sProperty.length === 0) ? "" : String(isPercentFormat ? (sProperty * 100) : sProperty);
        },
        /**
         * Constructs the main project payload including work packages and resources.
         * @param {Object} oProjects - Project master data
         * @param {Array} oWorkPackageData - Work package records
         * @param {Array} oResources - Resource records
         * @returns {Object|undefined} Structured project payload or undefined if project is empty
         */
        _constructPayload(oProjects, oWorkPackageData, oResources, oPricingCondition) {
            if (Object.keys(oProjects).length === 0) {
                return;
            }
            return {
                opportunityID: this._convertToString(oProjects.opportunityID),
                projectIdentifier: this._convertToString(oProjects.projectIdentifier),
                projectName: this._convertToString(oProjects.projectName),
                organizationID: this._convertToString(oProjects.organizationID),
                organizationName: this._convertToString(oProjects.organizationName),
                soldTo: this._convertToString(oProjects.soldTo),
                soldToName: this._convertToString(oProjects.soldToName),
                billTo: this._convertToString(oProjects.billTo),
                billToName: this._convertToString(oProjects.billToName),
                shipTo: this._convertToString(oProjects.shipTo),
                shipToName: this._convertToString(oProjects.shipToName),
                customerName: this._convertToString(oProjects.customerName),
                costCentre: this._convertToString(oProjects.costCentre),
                projectManagerID: this._convertToString(oProjects.projectManagerID),
                projectManagerName: this._convertToString(oProjects.projectManagerName),
                projectPartnerID: this._convertToString(oProjects.projectPartnerID),
                projectPartnerName: this._convertToString(oProjects.projectPartnerName),
                projectControllerID: this._convertToString(oProjects.projectControllerID),
                projectControllerName: this._convertToString(oProjects.projectControllerName),
                projectAccountantID: this._convertToString(oProjects.projectAccountantID),
                projectAccountantName: this._convertToString(oProjects.projectAccountantName),
                startDate: this._convertToString(oProjects.startDate),
                endDate: this._convertToString(oProjects.endDate),
                currency: this._convertToString(oProjects.currency),
                opportunityOwner: this._convertToString(oProjects.opportunityOwner),
                priceIncreasePercent: this._convertToString(oProjects.priceIncreasePercent),
                firstPriceRefreshDate: this._convertToString(oProjects.firstPriceRefreshDate),
                priceRefreshCountry: this._convertToString(oProjects.priceRefreshCountry),
                clientDeliveryMarket: this._convertToString(oProjects.clientDeliveryMarket),
                projectDesc: this._convertToString(oProjects.projectDescription),
                clientDeliveryMarketDesc: this._convertToString(oProjects.clientDeliveryMarketDescription),
                isKYC: this._parseBoolean(String(oProjects.isKYC)),
                priceIncreaseIndicator: this._parseBoolean(String(oProjects.priceIncreaseIndicator)),
                advisoryServiceIndicator: this._parseBoolean(String(oProjects.advisoryServiceIndicator)),
                publicProject: this._parseBoolean(String(oProjects.publicProject)),
                restrictTimePosting: this._parseBoolean(String(oProjects.restrictTimePosting)),
                useProjectBilling: this._parseBoolean(String(oProjects.useProjectBilling)),
                cpiRPIIndicator: this._convertToString(oProjects.cPIRPIIndicator),
                profitCentre: this._convertToString(oProjects.profitCentre),
                adminFee: this._convertToString(oProjects.adminFee, true),
                workPackages: [
                    ...(this._extractWorkPackages(oProjects.opportunityID, oProjects.projectIdentifier, oWorkPackageData, oResources, oPricingCondition))
                ]
            };
        },
        /**
         * Extracts work packages related to a specific project.
         * @param {string} sOpportunityID - Opportunity ID
         * @param {string} sProjectIdentifier - Project identifier
         * @param {Array} oWorkPackage - Work package records
         * @param {Array} oResources - Resource records
         * @returns {Array} Structured work package data
         */
        _extractWorkPackages(sOpportunityID, sProjectIdentifier, oWorkPackage, oResources, oPricingCondition) {
            const oPackages = [];
            for (const oPackage of oWorkPackage) {
                if (sOpportunityID === oPackage.opportunityID && sProjectIdentifier === oPackage.projectIdentifier) {
                    oPackages.push(
                        {
                            opportunityID: this._convertToString(oPackage.opportunityID),
                            projectIdentifier: this._convertToString(oPackage.projectIdentifier),
                            productID: this._convertToString(oPackage.productID),
                            productDescription: this._convertToString(oPackage.productDescription),
                            contractType: this._convertToString(oPackage.contractType),
                            workPackageName: this._convertToString(oPackage.workPackageName),
                            profitCenter: this._convertToString(oPackage.profitCenter),
                            billingFrequency: this._convertToString(oPackage.billingFrequency),
                            firstBillingDate: this._convertToString(oPackage.firstBillingDate),
                            subsequentBillingDate: this._convertToString(oPackage.subsequentBillingDate),
                            startDate: this._convertToString(oPackage.startDate),
                            endDate: this._convertToString(oPackage.endDate),
                            workPackageType: this._convertToString(oPackage.workPackageType),
                            affiliateIndicator: this._parseBoolean(String(oPackage.affiliateIndicator)),
                            combineWPForBilling: this._convertToString(oPackage.combineWPForBilling),
                            longDesc: this._convertToString(oPackage.longDescription),
                            billingAmount: oPackage.billingAmount ? String(oPackage.billingAmount) : "0.00",
                            firstBillingAmount: oPackage.firstBillingAmount ? String(oPackage.firstBillingAmount) : "0.00",
                            subsequentBillingAmountPerCycle: oPackage.subsequentBillingAmountPerCycle ? String(oPackage.subsequentBillingAmountPerCycle) : "0.00",
                            discountPercentage: this._convertToString(oPackage.discountPercentage, true),
                            acvValue: oPackage.aCVValue ? String(oPackage.aCVValue) : "0.00",
                            usagebasedMinimum: this._convertToString(oPackage.usagebasedminimumprice),
                            usagebasedFlatRate: this._convertToString(oPackage.usagebasedflatrate),
                            workPackageResources: [
                                ...(this._extractWorkPackageResources(oPackage.opportunityID, oPackage.projectIdentifier, oPackage.workPackageName, oResources)),
                            ],
                            pricingConditions: [
                                ...(this._extractPricingConditions(oPackage.opportunityID, oPackage.projectIdentifier, oPackage.workPackageName, oPricingCondition))
                            ]
                        }
                    );
                }
            }
            return oPackages;
        },
        /**
         * Extracts resources assigned to a specific work package.
         * @param {string} sOpportunityID - Opportunity ID
         * @param {string} sProjectIdentifier - Project identifier
         * @param {string} sWorkPackageName - Work package name
         * @param {Array} aResources - Resource records
         * @returns {Array} Structured work package resource data
         */
        _extractWorkPackageResources(sOpportunityID, sProjectIdentifier, sWorkPackageName, aResources) {
            const oResources = [];
            for (const oResource of aResources) {
                if (sOpportunityID === oResource.opportunityID && sProjectIdentifier === oResource.projectIdentifier && sWorkPackageName === oResource.workPackageName) {
                    oResources.push(
                        {
                            opportunityID: this._convertToString(oResource.opportunityID),
                            projectIdentifier: this._convertToString(oResource.projectIdentifier),
                            workPackageName: this._convertToString(oResource.workPackageName),
                            resourceID: this._convertToString(oResource.resourceID),
                            resourceName: this._convertToString(oResource.resourceName),
                            deliveryOrg: this._convertToString(oResource.deliveryOrg),
                            deliveryOrgName: this._convertToString(oResource.deliveryOrgName),
                            role: this._convertToString(oResource.role),
                            effort: oResource.effort ? String(oResource.effort) : "0.00",
                            isConfirmed: this._parseBoolean(String(oResource.isConfirmed))
                        }
                    );
                }
            }
            return oResources;
        },
        /**
         * Extracts pricing condition assigned to a specific work package.
         * @param {string} sOpportunityID - Opportunity ID
         * @param {string} sProjectIdentifier - Project identifier
         * @param {string} sWorkPackageName - Work package name
         * @param {Array} aPricingCondition - Pricing condition records
         * @returns {Array} Structured pricing condition data
         */
        _extractPricingConditions(sOpportunityID, sProjectIdentifier, sWorkPackageName, aPricingCondition) {
            const oResources = [];
            for (const oResource of aPricingCondition) {
                if (sOpportunityID === oResource.opportunityID && sProjectIdentifier === oResource.projectIdentifier && sWorkPackageName === oResource.workPackageName) {
                    oResources.push(
                        {
                            opportunityID: this._convertToString(oResource.opportunityID),
                            projectIdentifier: this._convertToString(oResource.projectIdentifier),
                            workPackageName: this._convertToString(oResource.workPackageName),
                            scaleQuantityFrom: this._convertToString(oResource.scaleQuantityFrom),
                            scaleQuantityTo: this._convertToString(oResource.scaleQuantityTo),
                            amount: this._convertToString(oResource.projectSpecificAmount),
                            pricingUnit: this._convertToString(oResource.per),
                            unitOfMeasure: this._convertToString(String(oResource.unitofMeasure))
                        }
                    );
                }
            }
            return oResources;
        }
    };
});