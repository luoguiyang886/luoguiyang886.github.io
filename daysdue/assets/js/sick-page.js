import { sickPay } from './calculators.js';
import { sickPayTicket } from './pay-tickets.js';
import { mountPayTool } from './pay-ui.js';

mountPayTool(sickPay, sickPayTicket);
