import { maternityPay } from './calculators.js';
import { maternityPayTicket } from './pay-tickets.js';
import { mountPayTool } from './pay-ui.js';

mountPayTool(maternityPay, maternityPayTicket);
