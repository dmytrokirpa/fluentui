import type { InstanceContext, PartDefinition, RenderContext } from './types';
import { partId } from './definePrimitive';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Calls back when the form of a control is reset. Forms may be associated later, so it listens to all of them. */
export function onFormReset(control: HTMLElement, callback: (event: Event) => void): () => void {
  const root = control.getRootNode();
  const listener = (event: Event) => {
    if (event.target === (control as Control).form && !event.defaultPrevented) {
      callback(event);
    }
  };
  root.addEventListener('reset', listener);
  return () => root.removeEventListener('reset', listener);
}

export interface ValidationOptions {
  /** Error that the browser can't know about, e.g. from the server. It is dismissed when the user changes the value. */
  error?: string;
}

export interface ValidationState {
  invalid: boolean;
  /** Text provided by the browser, in its language, or the `error` option. */
  message?: string;
  /** The failed constraint, a property of `ValidityState`. */
  reason?: string;
  /** Whether there is an error part for the reason. */
  matched?: boolean;
}

export interface ErrorProps {
  /** Property of `ValidityState` this is shown for, e.g. `valueMissing`. By default for all without an own error. */
  match?: Exclude<keyof ValidityState, 'valid'>;
}

type ValidationContext = InstanceContext<ValidationOptions, ValidationState>;

export const validationOptions = { error: 'string' } as const;

const valid: ValidationState = { invalid: false, message: undefined, reason: undefined, matched: undefined };

export const validationState = ({ error }: ValidationOptions): ValidationState =>
  error ? { invalid: true, message: error, reason: 'customError' } : valid;

const isInvalid = (control: Control) => control.willValidate && !control.validity.valid;

function getReason({ validity }: Control): string | undefined {
  if (validity.customError) {
    return 'customError';
  }
  // The properties are getters of the prototype.
  for (const key in validity) {
    if (key !== 'valid' && validity[key as keyof ValidityState]) {
      return key;
    }
  }
}

function setValidation(ctx: ValidationContext, next: ValidationState) {
  if ((Object.keys(valid) as (keyof ValidationState)[]).some(key => ctx.state[key] !== next[key])) {
    ctx.setState({ ...ctx.state, ...next });
  }
}

function reflectValidity(ctx: ValidationContext, control: Control) {
  const reason = getReason(control);
  setValidation(
    ctx,
    isInvalid(control)
      ? {
          invalid: true,
          message: control.validationMessage,
          reason,
          matched: ctx.elements('error').some(error => error.dataset.match === reason),
        }
      : valid,
  );
}

const isFirstInvalid = (control: Control) =>
  !control.form || Array.from(control.form.elements).find(element => isInvalid(element as Control)) === control;

/**
 * Constraint validation of the browser, shown in the page instead of a bubble: when the form is submitted, when a value
 * was changed, and until it is corrected. The same moments as `:user-invalid`.
 */
// eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types -- inferred, so that part props keep their types
export function createValidation(controlParts: readonly string[]) {
  const getControls = (ctx: ValidationContext) => controlParts.flatMap(part => ctx.elements(part)) as Control[];

  /** Does not remove errors set by the consumer with `setCustomValidity`. */
  const setError = (ctx: ValidationContext, error: string | undefined, previous: string | undefined) =>
    getControls(ctx).forEach(control => {
      if (error || (previous && control.validationMessage === previous)) {
        control.setCustomValidity(error ?? '');
      }
    });

  /** Runs after all listeners of the event, which may call `setCustomValidity`. */
  const defer = (event: Event, callback: (control: Control) => void) => {
    const control = event.currentTarget as Control;
    control.ownerDocument.defaultView?.setTimeout(() => callback(control));
  };

  return {
    /** Attributes of the element that is described by the hint and the message. */
    attrs: (ctx: RenderContext<ValidationOptions, ValidationState>) => ({
      'aria-describedby': `${partId(ctx, 'hint')} ${partId(ctx, 'message')}`,
      'aria-invalid': ctx.state.invalid ? 'true' : undefined,
    }),

    control: {
      on: {
        invalid(event: Event, ctx: ValidationContext) {
          const control = event.currentTarget as Control;
          // Hides the bubble, but then the browser does not focus the control either.
          event.preventDefault();
          reflectValidity(ctx, control);
          if (isFirstInvalid(control)) {
            control.focus();
          }
        },
        input(event: Event, ctx: ValidationContext) {
          setError(ctx, undefined, ctx.options.error);
          defer(event, control => ctx.state.invalid && reflectValidity(ctx, control));
        },
        change(event: Event, ctx: ValidationContext) {
          setError(ctx, undefined, ctx.options.error);
          defer(event, control => reflectValidity(ctx, control));
        },
      },
      mount(control: HTMLElement, ctx: ValidationContext) {
        if (ctx.options.error) {
          (control as Control).setCustomValidity(ctx.options.error);
        }
        return onFormReset(control, () => {
          setError(ctx, undefined, ctx.options.error);
          setValidation(ctx, valid);
        });
      },
    },

    update(ctx: ValidationContext, previous: ValidationOptions) {
      const { error } = ctx.options;
      if (error === previous.error) {
        return;
      }
      setError(ctx, error, previous.error);
      const [control] = getControls(ctx);
      if (control && (error || ctx.state.invalid)) {
        reflectValidity(ctx, control);
      }
    },

    parts: {
      hint: { tag: 'div', attrs: ctx => ({ id: partId(ctx, 'hint') }) },
      /** Contains the message of the browser by default, or `error` parts. Has to be rendered at all times. */
      message: {
        tag: 'div',
        attrs: ctx => ({ id: partId(ctx, 'message'), 'aria-live': 'polite' }),
        text: ctx => ctx.state.message,
      },
      error: {
        tag: 'div',
        props: ['match'],
        attrs: ({ state }, { match }: ErrorProps) => ({
          'data-match': match,
          hidden: state.invalid && (match ? match === state.reason : !state.matched) ? undefined : true,
        }),
        text: (ctx, { match }: ErrorProps) => (match ? undefined : ctx.state.message),
      },
    } satisfies Record<string, PartDefinition<ValidationOptions, ValidationState>>,
  };
}
