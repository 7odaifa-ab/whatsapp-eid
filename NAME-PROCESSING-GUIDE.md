# Advanced Name Processing Tools for WhatsApp Contacts

This guide explains how to use the advanced name processing tools to automatically fill the "اسمك له" (custom_name) field based on specific conditions.

## 📁 Files Created

1. **`3-name-processor.js`** - Basic name processing tool
2. **`4-advanced-processor.js`** - Advanced processor with config support
3. **`name-config.json`** - Configuration file for processing rules

## 🚀 Quick Start

### 1. Basic Usage (First Name + Arabic Only)

```bash
npm run process-names
```

This will:
- Extract first names only
- Process only Arabic names
- Skip non-Arabic names
- Remove titles like "دكتور", "شيخ", etc.

### 2. Advanced Usage

```bash
npm run advanced-processor
```

Uses the configuration from `name-config.json` for more control.

### 3. Demo Mode

```bash
npm run demo-names
```

Shows examples of how names are processed with different settings.

## ⚙️ Configuration Options

Edit `name-config.json` to customize processing rules:

```json
{
  "processing_options": {
    "extractFirst": true,      // Extract first name only
    "arabicOnly": true,        // Process only Arabic names
    "maxLength": null,         // Maximum name length (null = unlimited)
    "removeTitles": true,      // Remove titles like "دكتور", "شيخ"
    "capitalize": false        // Capitalize names (not needed for Arabic)
  }
}
```

## 📋 Processing Conditions

### Arabic Name Detection

The tool automatically detects Arabic names using these patterns:
- Only Arabic letters and spaces: `^[أ-ي\s]+$`
- Common Arabic first names (محمد, أحمد, فاطمة, etc.)
- Arabic prefixes (عبد, أبو, أم, بن, بنت)

### Non-Arabic Filtering

Automatically skips names containing:
- Only Latin letters: `^[a-zA-Z\s]+$`
- Common English names (John, Mary, David, etc.)
- Numbers or special characters

### Title Removal

Automatically removes these titles:
- د., دكتور, شيخ, سيد, سيدة
- أستاذ, أستاذة, مهندس, محام
- أبو, أم, ال

## 🎯 Use Cases

### Case 1: First Names Only, Arabic Only
```json
{
  "extractFirst": true,
  "arabicOnly": true
}
```
**Result:** "محمد أحمد علي" → "محمد"

### Case 2: All Names, No Arabic Filter
```json
{
  "extractFirst": true,
  "arabicOnly": false
}
```
**Result:** "John Smith" → "John"

### Case 3: Short Names Only (Max 6 characters)
```json
{
  "extractFirst": true,
  "arabicOnly": true,
  "maxLength": 6
}
```
**Result:** "عبدالرحمن" → "عبدالر"

### Case 4: Full Names, No Processing
```json
{
  "extractFirst": false,
  "arabicOnly": true,
  "removeTitles": false
}
```
**Result:** "دكتور محمد أحمد" → "دكتور محمد أحمد"

## 🔧 Advanced Features

### Custom Conditions

You can create custom processing conditions:

```javascript
const processor = new AdvancedNameProcessor();

// Process names containing "محمد" only
const customProcessor = processor.processWithConditions({
  mustContain: 'محمد',
  maxLength: 8
});

const result = customProcessor('محمد أحمد علي'); // "محمد"
```

### Batch Processing

Process multiple files with different rules:

```javascript
const batchRules = [
  {
    name: 'Arabic first names only',
    inputFile: 'contacts1.xlsx',
    outputFile: 'processed1.xlsx',
    options: { extractFirst: true, arabicOnly: true }
  },
  {
    name: 'All names short',
    inputFile: 'contacts2.xlsx', 
    outputFile: 'processed2.xlsx',
    options: { extractFirst: true, arabicOnly: false, maxLength: 5 }
  }
];

processor.batchProcess(batchRules);
```

## 📊 Example Results

| Original Name | Settings | Result |
|---------------|----------|--------|
| محمد أحمد علي | First name, Arabic only | محمد |
| فاطمة بنت محمد | First name, Arabic only | فاطمة |
| دكتور خالد العتيبي | First name, Arabic only, remove titles | خالد |
| John Smith | First name, Arabic only | (skipped) |
| أبو عبد الرحمن | First name, Arabic only, remove titles | عبد |
| الشيخ محمد بن عبدالله | First name, Arabic only, remove titles | محمد |

## 🔄 Workflow Integration

1. **Fetch Contacts:**
   ```bash
   npm run fetch-contacts
   ```

2. **Process Names:**
   ```bash
   npm run advanced-processor
   ```

3. **Review & Edit:**
   - Open `contacts_processed.xlsx`
   - Manually adjust any names if needed

4. **Send Messages:**
   ```bash
   npm run send-messages
   ```

## 🛠️ Troubleshooting

### Common Issues

1. **"Input file not found"**
   - Make sure `contacts.xlsx` exists in the same directory
   - Run `npm run fetch-contacts` first

2. **"No contacts processed"**
   - Check if contacts have names in the "name" column
   - Verify Arabic-only setting isn't too restrictive

3. **"Configuration error"**
   - Check `name-config.json` for valid JSON syntax
   - Use default config by deleting or renaming the file

### Debug Mode

Add detailed logging by modifying the config:

```json
{
  "debug": true,
  "log_rejections": true
}
```

## 🎨 Customization Ideas

### Regional Name Patterns

Add regional name variations to `name-config.json`:

```json
"arabic_patterns": [
  "^[أ-ي\\s]+$",
  "\\b(محمد|أحمد|عبدالله|عبدالرحمن|خالد|سعد|عمر|علي|حسن|حسين)\\b",
  "\\b(فاطمة|خديجة|عائشة|مريم|سارة|هاجر|رقيه|زينب)\\b",
  // Add Gulf-specific names
  "\\b(نايف|تركي|سعود|فيصل|خالد|بندر|محمد|عبدالعزيز)\\b",
  // Add Levantine-specific names  
  "\\b(سمير|وسيم|جهاد|باسل|زياد|عمر|ياسر)\\b"
]
```

### Professional Titles

Add more professional titles:

```json
"titles_to_remove": [
  "د\\.", "دكتور", "شيخ", "سيد", "سيدة",
  "أستاذ", "أستاذة", "مهندس", "محام",
  "دكتوراه", "أبو", "أم", "ال",
  "الأستاذ", "الدكتور", "الشيخ", "السيد"
]
```

## 📞 Support

If you need help with custom processing rules or encounter issues:

1. Check the demo output: `npm run demo-names`
2. Verify your config file syntax
3. Test with a small sample first
4. Check the console output for detailed error messages

---

**Tip:** Always backup your original `contacts.xlsx` before running the processor!
