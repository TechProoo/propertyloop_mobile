import api from "../client";

export interface Bank {
  name: string;
  code: string;
}

export interface BankAccount {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  bankName: string;
}

const paymentsService = {
  listBanks(): Promise<Bank[]> {
    return api.get("/payments/banks").then((r) => {
      const d = r.data;
      return Array.isArray(d) ? d : (d?.banks ?? d?.data ?? []);
    });
  },
  getBankAccount(): Promise<BankAccount | null> {
    return api
      .get("/payments/bank-account")
      .then((r) => r.data ?? null)
      .catch(() => null);
  },
  /**
   * Ask Paystack who owns this account number at this bank. Returns the real
   * account holder name so the owner can confirm before saving — guarding
   * against payouts to a mistyped / wrong account.
   */
  resolveAccount(
    accountNumber: string,
    bankCode: string,
  ): Promise<{ accountNumber: string; accountName: string }> {
    return api
      .get("/payments/resolve-account", {
        params: { account_number: accountNumber, bank_code: bankCode },
      })
      .then((r) => r.data);
  },
  saveBankAccount(payload: BankAccount): Promise<any> {
    return api.post("/payments/bank-account", payload).then((r) => r.data);
  },
};

export default paymentsService;
