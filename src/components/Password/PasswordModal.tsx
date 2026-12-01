import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { readApiError } from "../../api/admin";
import { PasswordInput } from "../../uikit/PasswordInput";
import { PasswordRequirements } from "../../uikit/PasswordRequirements";
import {
  validatePassword,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
} from "../../utils/password";
import { ModalShell, fieldClass, labelClass } from "../Directory/ModalShell";

export interface PasswordValues {
  currentPassword: string;
  newPassword: string;
}

interface Inputs extends PasswordValues {
  confirmPassword: string;
}

interface Props {
  title: string;
  subtitle?: string;
  /** Своя смена пароля спрашивает текущий; админская — нет. */
  askCurrent: boolean;
  /** Что показать после успеха вместо формы. */
  successMessage: string;
  submit: (values: PasswordValues) => Promise<unknown>;
  onClose: () => void;
}

/**
 * Серверные отказы, которые человек может исправить сам, — переводим; остальное
 * показываем как есть, не глотая.
 */
const KNOWN_ERRORS: Record<string, string> = {
  "Current password is incorrect": "password.currentIncorrect",
  "New password must differ from the current one": "password.mustDiffer",
};

/**
 * Новый пароль с подтверждением и живым чек-листом правил — те же правила, что
 * при регистрации, и тот же их источник (`utils/password`).
 *
 * После успеха форма сменяется сообщением: смена пароля закрывает все сессии
 * аккаунта, и об этом лучше сказать явно, чем молча закрыть окно.
 */
export const PasswordModal = ({
  title,
  subtitle,
  askCurrent,
  successMessage,
  submit,
  onClose,
}: Props) => {
  const { t } = useTranslation();
  const [isPending, setIsPending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Inputs>({ mode: "onTouched" });

  const newPassword = useWatch({
    control,
    name: "newPassword",
    defaultValue: "",
  });

  const onSubmit = handleSubmit(async (values) => {
    setIsPending(true);
    setServerError(null);
    try {
      await submit({
        currentPassword: values.currentPassword ?? "",
        newPassword: values.newPassword,
      });
      setIsDone(true);
    } catch (error) {
      const { message } = readApiError(error);
      const known = message ? KNOWN_ERRORS[message] : undefined;
      setServerError(
        known ? t(known) : (message ?? t("password.changeError")),
      );
    } finally {
      setIsPending(false);
    }
  });

  if (isDone) {
    return (
      <ModalShell
        title={title}
        submitLabel={t("common.close")}
        onSubmit={(event) => {
          event.preventDefault();
          onClose();
        }}
        onClose={onClose}
      >
        <p className="text-lg text-white">{successMessage}</p>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title={title}
      subtitle={subtitle}
      error={serverError}
      isPending={isPending}
      submitLabel={t("common.save")}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      {askCurrent && (
        <label className="flex flex-col gap-2">
          <span className={labelClass}>{t("password.current")}</span>
          <PasswordInput
            autoComplete="current-password"
            className={fieldClass}
            {...register("currentPassword", {
              required: "validation.passwordRequired",
            })}
          />
          {errors.currentPassword && (
            <span className="text-sm text-error">
              {t(errors.currentPassword.message ?? "")}
            </span>
          )}
        </label>
      )}

      <label className="flex flex-col gap-2">
        <span className={labelClass}>{t("password.new")}</span>
        <PasswordInput
          autoComplete="new-password"
          className={fieldClass}
          {...register("newPassword", {
            required: "validation.passwordRequired",
            validate: validatePassword,
          })}
        />
        {errors.newPassword && (
          <span className="text-sm text-error">
            {t(errors.newPassword.message ?? "", {
              min: PASSWORD_MIN_LENGTH,
              max: PASSWORD_MAX_LENGTH,
            })}
          </span>
        )}
        <PasswordRequirements value={newPassword} />
      </label>

      <label className="flex flex-col gap-2">
        <span className={labelClass}>{t("auth.fieldConfirm")}</span>
        <PasswordInput
          autoComplete="new-password"
          className={fieldClass}
          {...register("confirmPassword", {
            required: "validation.confirmRequired",
            validate: (value) =>
              value === newPassword || "validation.passwordsMismatch",
          })}
        />
        {errors.confirmPassword && (
          <span className="text-sm text-error">
            {t(errors.confirmPassword.message ?? "")}
          </span>
        )}
      </label>
    </ModalShell>
  );
};
