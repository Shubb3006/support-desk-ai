interface InputFieldProps {
    label: string;
    name: string;
    type: string;
    value: string;
    placeholder: string;
    autoComplete: string;
    error?: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void
}

export default function InputField({
    label,
    name,
    type,
    value,
    placeholder,
    autoComplete,
    error,
    onChange,
    onBlur,
}: InputFieldProps) {
    const id = `${name}`;

    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-gray-700">
                {label}
            </label>

            <input
                id={id}
                name={name}
                type={type}
                value={value}
                onChange={onChange}
                onBlur={onBlur}
                placeholder={placeholder}
                autoComplete={autoComplete}
                aria-invalid={Boolean(error)}
                className={`rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${error ? "border-red-500" : "border-gray-300"
                    }`}
            />

            {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
    );
}