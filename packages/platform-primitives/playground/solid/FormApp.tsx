/** @jsxImportSource @solidjs/web */
import { createSignal, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  Checkbox,
  Combobox,
  ComboboxControl,
  ComboboxInput,
  ComboboxListbox,
  ComboboxOption,
  ComboboxSurface,
  Field,
  FieldContainer,
  FieldError,
  FieldHint,
  FieldInput,
  FieldLabel,
  FieldMessage,
  FieldSelect,
  FieldTextarea,
  Radio,
  RadioError,
  RadioFieldset,
  RadioGroup,
  RadioHint,
  RadioLabel,
  RadioLegend,
  RadioMessage,
  Switch,
} from '../../src/solid/index';

export const FormApp = (): JSX.Element => {
  const [log, setLog] = createSignal('none');
  const [error, setError] = createSignal<string>();
  const [speed, setSpeed] = createSignal('slow');
  const [parts, setParts] = createSignal([true, false]);
  const all = () => parts().every(Boolean);

  return (
    <main>
      <form
        onSubmit={event => {
          event.preventDefault();
          const data = new URLSearchParams(new FormData(event.currentTarget) as never);
          // What a server would answer.
          setError(data.get('email') === 'taken@example.com' ? 'This address is taken' : undefined);
          setLog(data.toString());
        }}
      >
        <Field error={error()}>
          <FieldContainer>
            <FieldLabel>Email</FieldLabel>
            <FieldInput type="email" name="email" required />
            <FieldHint>We never share it</FieldHint>
            <FieldMessage>
              <FieldError match="valueMissing">Enter your email</FieldError>
              <FieldError />
            </FieldMessage>
          </FieldContainer>
        </Field>

        <Field>
          <FieldContainer>
            <FieldLabel>Comment</FieldLabel>
            <FieldTextarea name="comment" defaultValue="Hello" />
            <FieldMessage />
          </FieldContainer>
        </Field>

        <Field>
          <FieldContainer>
            <FieldLabel>Country</FieldLabel>
            <FieldSelect name="country" required>
              <option value="">Select</option>
              <option value="no">Norway</option>
              <option value="pe">Peru</option>
            </FieldSelect>
            <FieldMessage />
          </FieldContainer>
        </Field>

        <Field>
          <FieldContainer>
            <FieldLabel>City</FieldLabel>
            <Combobox>
              <ComboboxControl>
                <FieldInput as={ComboboxInput} name="city" required />
              </ComboboxControl>
              <ComboboxSurface>
                <ComboboxListbox aria-label="Cities">
                  <ComboboxOption value="oslo">Oslo</ComboboxOption>
                  <ComboboxOption value="lima">Lima</ComboboxOption>
                </ComboboxListbox>
              </ComboboxSurface>
            </Combobox>
            <FieldMessage />
          </FieldContainer>
        </Field>

        <RadioGroup name="size" required>
          <RadioFieldset>
            <RadioLegend>Size</RadioLegend>
            <RadioLabel>
              <Radio value="small" /> Small
            </RadioLabel>
            <RadioLabel>
              <Radio value="large" /> Large
            </RadioLabel>
            <RadioHint>Can be changed later</RadioHint>
            <RadioMessage>
              <RadioError match="valueMissing">Choose a size</RadioError>
            </RadioMessage>
          </RadioFieldset>
        </RadioGroup>

        <RadioGroup name="color" defaultValue="red">
          <RadioFieldset>
            <RadioLegend>Color</RadioLegend>
            <RadioLabel>
              <Radio value="red" /> Red
            </RadioLabel>
            <RadioLabel>
              <Radio value="blue" /> Blue
            </RadioLabel>
          </RadioFieldset>
        </RadioGroup>

        <Field>
          <FieldContainer>
            <Checkbox name="terms" required />
            <FieldLabel>Accept terms</FieldLabel>
            <FieldMessage />
          </FieldContainer>
        </Field>

        <Field>
          <FieldContainer>
            <Switch name="news" defaultChecked />
            <FieldLabel>Newsletter</FieldLabel>
          </FieldContainer>
        </Field>

        <button data-part="button">Submit</button>
        <button data-part="button" type="reset">
          Reset
        </button>
      </form>

      <RadioGroup value={speed()} onValueChange={(_, data) => data.value !== 'warp' && setSpeed(data.value)}>
        <RadioFieldset>
          <RadioLegend>Speed</RadioLegend>
          <RadioLabel>
            <Radio value="slow" /> Slow
          </RadioLabel>
          <RadioLabel>
            <Radio value="fast" /> Fast
          </RadioLabel>
          <RadioLabel>
            <Radio value="warp" /> Warp
          </RadioLabel>
        </RadioFieldset>
      </RadioGroup>

      <Field>
        <FieldContainer>
          <Checkbox
            checked={all()}
            indeterminate={!all() && parts().some(Boolean)}
            onChange={event => setParts([event.target.checked, event.target.checked])}
          />
          <FieldLabel>All</FieldLabel>
        </FieldContainer>
      </Field>
      <For each={[0, 1]}>
        {index => (
          <Field>
            <FieldContainer>
              <Checkbox
                checked={parts()[index]}
                onChange={event => setParts(parts().map((part, i) => (i === index ? event.target.checked : part)))}
              />
              <FieldLabel>{`Part ${index + 1}`}</FieldLabel>
            </FieldContainer>
          </Field>
        )}
      </For>

      <output>{log()}</output>
    </main>
  );
};
