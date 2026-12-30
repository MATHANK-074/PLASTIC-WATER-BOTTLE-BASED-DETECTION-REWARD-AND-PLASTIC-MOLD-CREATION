/**
 * Pure state machine controller for the Virtual Recycling Machine User Workflow.
 * Software-only simulation — no physical hardware dependencies.
 */

export const MACHINE_STATES = Object.freeze({
  IDLE: "IDLE",
  READY_TO_SCAN: "READY_TO_SCAN",
  DETECTING: "DETECTING",
  DOOR_OPEN: "DOOR_OPEN",
  WAITING_FOR_INSERTION: "WAITING_FOR_INSERTION",
  PROCESSING: "PROCESSING",
  REWARD_CALCULATION: "REWARD_CALCULATION",
  PAYMENT_SUCCESS: "PAYMENT_SUCCESS",
  RESET: "RESET",
});

export const DEFAULT_REWARD_PER_BOTTLE_INR = 5;
const MOBILE_REGEX = /^[6-9]\d{9}$/;

export function isValidMobileNumber(value) {
  return typeof value === "string" && MOBILE_REGEX.test(value.trim());
}

export function maskMobileNumber(value) {
  if (!value || value.length < 4) {
    return "******";
  }
  return `******${value.slice(-4)}`;
}

export function generateSessionId() {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `VEND-${Date.now()}-${rand}`;
}

export function createInitialMachineState(
  rewardPerBottleInr = DEFAULT_REWARD_PER_BOTTLE_INR
) {
  return {
    machineState: MACHINE_STATES.IDLE,
    sessionId: null,
    userId: null,
    mobileNumber: "",
    sessionCreatedAt: null,
    firstGateOpen: false,
    secondGateOpen: false,
    irSensorStatus: "No object",
    acceptanceLock: false,
    acceptedBottles: 0,
    rewardPerBottleInr,
    currentRewardInr: 0,
    sessionSubmitted: false,
    savedConfirmation: null,
    lastError: "",
  };
}

export function startVendingSession(
  state,
  mobileNumber,
  sessionId = generateSessionId(),
  createdAt = new Date().toISOString(),
  userId = null
) {
  const cleaned = typeof mobileNumber === "string" ? mobileNumber.trim() : "";
  if (!isValidMobileNumber(cleaned)) {
    return {
      ...state,
      lastError: "Please enter a valid 10-digit mobile number.",
    };
  }
  if (state.machineState !== MACHINE_STATES.IDLE) {
    return {
      ...state,
      lastError: `Cannot start a new session while in ${state.machineState} state.`,
    };
  }

  return {
    ...state,
    machineState: MACHINE_STATES.READY_TO_SCAN,
    sessionId,
    userId,
    mobileNumber: cleaned,
    sessionCreatedAt: createdAt,
    firstGateOpen: false,
    secondGateOpen: false,
    irSensorStatus: "No object",
    acceptanceLock: false,
    acceptedBottles: 0,
    currentRewardInr: 0,
    sessionSubmitted: false,
    savedConfirmation: null,
    lastError: "",
  };
}

export function startDetection(state) {
  if (
    state.machineState !== MACHINE_STATES.READY_TO_SCAN &&
    state.machineState !== MACHINE_STATES.REWARD_CALCULATION
  ) {
    return {
      ...state,
      lastError: `Cannot start scan while machine is in ${state.machineState} state.`,
    };
  }
  return {
    ...state,
    machineState: MACHINE_STATES.DETECTING,
    firstGateOpen: false,
    secondGateOpen: false,
    acceptanceLock: false,
    irSensorStatus: "No object",
    lastError: "",
  };
}

export function cancelOrTimeoutDetection(state) {
  if (state.machineState !== MACHINE_STATES.DETECTING) {
    return state;
  }
  return {
    ...state,
    machineState:
      state.acceptedBottles > 0
        ? MACHINE_STATES.REWARD_CALCULATION
        : MACHINE_STATES.READY_TO_SCAN,
    firstGateOpen: false,
    secondGateOpen: false,
  };
}

export function handleBottleDetected(state) {
  if (state.machineState !== MACHINE_STATES.DETECTING) {
    return {
      ...state,
      lastError: `Ignored detection: machine is in ${state.machineState} state.`,
    };
  }
  return {
    ...state,
    machineState: MACHINE_STATES.DOOR_OPEN,
    firstGateOpen: true,
    secondGateOpen: false,
    acceptanceLock: false,
    lastError: "",
  };
}

export function enterWaitingForInsertion(state) {
  if (state.machineState !== MACHINE_STATES.DOOR_OPEN) {
    return {
      ...state,
      lastError: `Cannot wait for insertion from ${state.machineState} state.`,
    };
  }
  return {
    ...state,
    machineState: MACHINE_STATES.WAITING_FOR_INSERTION,
    firstGateOpen: true,
    secondGateOpen: false,
    lastError: "",
  };
}

export function simulateNoObject(state) {
  const message =
    state.machineState === MACHINE_STATES.WAITING_FOR_INSERTION
      ? "IR sensor not triggered: please insert the bottle into the first gate."
      : "";
  return {
    ...state,
    irSensorStatus: "No object",
    lastError: message,
  };
}

export function simulateBottleInserted(state) {
  if (
    state.machineState !== MACHINE_STATES.WAITING_FOR_INSERTION ||
    state.acceptanceLock
  ) {
    return {
      ...state,
      lastError:
        "Duplicate or premature insertion rejected: machine is not waiting for insertion.",
    };
  }
  return {
    ...state,
    machineState: MACHINE_STATES.PROCESSING,
    firstGateOpen: false,
    secondGateOpen: true,
    irSensorStatus: "Bottle inserted",
    acceptanceLock: true,
    lastError: "",
  };
}

export function completeSecondGateAcceptance(state) {
  if (
    state.machineState !== MACHINE_STATES.PROCESSING ||
    !state.secondGateOpen
  ) {
    return {
      ...state,
      lastError: `Cannot complete bottle acceptance from ${state.machineState} state.`,
    };
  }
  const nextAccepted = state.acceptedBottles + 1;
  const nextReward = nextAccepted * state.rewardPerBottleInr;
  return {
    ...state,
    machineState: MACHINE_STATES.REWARD_CALCULATION,
    firstGateOpen: false,
    secondGateOpen: false,
    acceptanceLock: false,
    acceptedBottles: nextAccepted,
    currentRewardInr: nextReward,
    lastError: "",
  };
}

export function failSecondGateOperation(
  state,
  reason = "Please insert a valid plastic water bottle."
) {
  if (state.machineState !== MACHINE_STATES.PROCESSING) {
    return state;
  }
  return {
    ...state,
    machineState: MACHINE_STATES.READY_TO_SCAN,
    firstGateOpen: false,
    secondGateOpen: false,
    acceptanceLock: false,
    irSensorStatus: "No object",
    lastError: reason,
  };
}

export function completeSessionSubmission(state, savedRecord) {
  if (state.sessionSubmitted || state.machineState === MACHINE_STATES.PAYMENT_SUCCESS) {
    return {
      ...state,
      lastError: "Duplicate session submission prevented.",
    };
  }
  if (state.acceptedBottles <= 0) {
    return {
      ...state,
      lastError: "Cannot finish session without at least one accepted bottle.",
    };
  }
  return {
    ...state,
    machineState: MACHINE_STATES.PAYMENT_SUCCESS,
    sessionSubmitted: true,
    savedConfirmation: savedRecord,
    lastError: "",
  };
}

export function triggerMachineReset(state) {
  return {
    ...createInitialMachineState(state.rewardPerBottleInr),
    machineState: MACHINE_STATES.RESET,
  };
}

export function finishMachineReset(state) {
  if (state.machineState !== MACHINE_STATES.RESET) {
    return state;
  }
  return createInitialMachineState(state.rewardPerBottleInr);
}
