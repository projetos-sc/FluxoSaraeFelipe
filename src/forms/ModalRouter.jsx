import React from "react";
import TransactionForm from "./TransactionForm";
import CardForm from "./CardForm";
import CardPurchaseForm from "./CardPurchaseForm";
import StatementPaymentForm from "./StatementPaymentForm";
import InvestmentForm from "./InvestmentForm";
import GoalForm from "./GoalForm";
import GoalAdjustForm from "./GoalAdjustForm";

export default function ModalRouter({ modal, onClose, data, setData, addItem, updateItem, removeItem, month, profileFilter, showToast }) {
  const defaultProfile = profileFilter !== "all" ? profileFilter : undefined;
  if (modal.type === "transaction") return <TransactionForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} month={month} defaultProfile={defaultProfile} showToast={showToast} />;
  if (modal.type === "card") return <CardForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} defaultProfile={defaultProfile} showToast={showToast} />;
  if (modal.type === "cardPurchase") return <CardPurchaseForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} defaultProfile={defaultProfile} showToast={showToast} month={month} />;
  if (modal.type === "statementPayment") return <StatementPaymentForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} showToast={showToast} />;
  if (modal.type === "investment") return <InvestmentForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} defaultProfile={profileFilter !== "all" ? profileFilter : undefined} showToast={showToast} />;
  if (modal.type === "goal") return <GoalForm modal={modal} onClose={onClose} data={data} addItem={addItem} updateItem={updateItem} defaultProfile={defaultProfile} showToast={showToast} />;
  if (modal.type === "goalAdjust") return <GoalAdjustForm modal={modal} onClose={onClose} updateItem={updateItem} showToast={showToast} />;
  return null;
}
