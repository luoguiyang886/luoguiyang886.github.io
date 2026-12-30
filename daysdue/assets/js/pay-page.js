import { holidayPay } from './calculators.js';
import { holidayPayTicket } from './pay-tickets.js';
import { mountPayTool } from './pay-ui.js';

mountPayTool(holidayPay, holidayPayTicket);
