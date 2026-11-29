package com.converge.service;

public class AccountTypeMismatchException extends RuntimeException {
    private final String registeredAccountType;
    private final String attemptedAccountType;

    public AccountTypeMismatchException(String message, String registeredAccountType, String attemptedAccountType) {
        super(message);
        this.registeredAccountType = registeredAccountType;
        this.attemptedAccountType = attemptedAccountType;
    }

    public String getRegisteredAccountType() {
        return registeredAccountType;
    }

    public String getAttemptedAccountType() {
        return attemptedAccountType;
    }
}
