'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { readStreamableValue } from 'ai/rsc';
import { Bot, FileText, Loader, Send, Sparkles, Wand2 } from 'lucide-react';

import { getSanitizedTextStreamAction } from './actions';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

const formSchema = z.object({
  text: z.string().min(10, 'Please enter at least 10 characters.'),
  sanitizationRequest: z
    .string()
    .min(5, 'Please describe your sanitization request.'),
});

type FormData = z.infer<typeof formSchema>;
type Result = { sanitizedText: string; toolUsed: string };

const SAMPLES = [
  {
    id: 'pii',
    name: 'Anonymize Personal Information (PII)',
    text: 'Contact Jane Doe at jane.doe@email.com or (555) 123-4567. Her address is 123 Main St, Anytown, USA 12345. Born on 1990-01-15.',
    request: 'Anonymize all PII in this text.',
  },
  {
    id: 'financial',
    name: 'Redact Financial Data',
    text: 'Please transfer $5,000 to my account with IBAN US12345678901234567890. My credit card is 1234-5678-9012-3456. My crypto wallet is 0x123abc...',
    request: 'Redact financial data like IBANs and credit card numbers.',
  },
];

const progressSteps: { [key: string]: { value: number; text: string } } = {
  mcp_connect_start: { value: 10, text: 'Connecting to MCP server...' },
  mcp_connect_finish: { value: 25, text: 'Connected to MCP server.' },
  list_tools: { value: 40, text: 'Fetching available tools...' },
  select_tool: { value: 60, text: 'AI is selecting the right tool...' },
  tool_exec_start: { value: 80, text: 'Executing sanitization tool...' },
  tool_exec_finish: { value: 100, text: 'Sanitization complete!' },
};

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState({ value: 0, text: 'Ready' });
  const [rawText, setRawText] = useState('');

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      text: '',
      sanitizationRequest: '',
    },
  });

  const handleSampleSelect = (value: string) => {
    const sample = SAMPLES.find((s) => s.id === value);
    if (sample) {
      form.setValue('text', sample.text);
      form.setValue('sanitizationRequest', sample.request);
    }
  };

  async function onSubmit(data: FormData) {
    setIsLoading(true);
    setResult(null);
    setProgress({ value: 0, text: 'Initializing...' });
    setRawText(data.text);

    try {
      const streamValue = await getSanitizedTextStreamAction(data);

      for await (const value of readStreamableValue(streamValue)) {
        if (value && 'step' in value) {
          const stepInfo = progressSteps[value.step];
          if (stepInfo) {
            setProgress(stepInfo);
          }
        }
        if (value && 'result' in value) {
          setResult(value.result);
        }
      }
    } catch (error) {
      console.error('An error occurred:', error);
      setProgress({
        value: 100,
        text: 'An error occurred. Please check the console.',
      });
    }

    setIsLoading(false);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8 md:p-12 bg-background">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center">
          <h1 className="font-headline text-4xl sm:text-5xl font-bold tracking-tight text-foreground flex items-center justify-center gap-3">
            <Wand2 className="h-10 w-10 text-primary" />
            SanitizeAI
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Protect sensitive information using AI-powered tool selection with
            the Model Context Protocol (MCP).
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sanitize Your Text</CardTitle>
            <CardDescription>
              Enter text and a sanitization goal. Our AI agent will pick the
              right tool and process it for you.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <Label>Load a sample</Label>
                  <Select onValueChange={handleSampleSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a sample dataset..." />
                    </SelectTrigger>
                    <SelectContent>
                      {SAMPLES.map((sample) => (
                        <SelectItem key={sample.id} value={sample.id}>
                          {sample.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Text to Sanitize</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Paste your text here..."
                          className="min-h-[150px] resize-y"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sanitizationRequest"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sanitization Intent</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., 'Anonymize PII' or 'Redact financial data'"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <Loader className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  {isLoading ? 'Sanitizing...' : 'Sanitize Text'}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        {(isLoading || result) && (
          <Card>
            <CardHeader>
              <CardTitle>Processing Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Progress value={progress.value} />
                <p className="text-center text-sm text-muted-foreground">
                  {progress.text}
                </p>

                {result && !isLoading && (
                  <Tabs defaultValue="sanitized" className="w-full pt-4">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="sanitized">
                        <Sparkles className="mr-2" />
                        Sanitized Text
                      </TabsTrigger>
                      <TabsTrigger value="tool">
                        <Bot className="mr-2" />
                        Tool Used
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="sanitized">
                      <Card className="mt-2">
                        <CardContent className="p-4 bg-muted/50 rounded-lg whitespace-pre-wrap font-mono text-sm">
                          {result.sanitizedText}
                        </CardContent>
                        <CardContent className="p-4 pt-0">
                           <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                <FileText className="mr-2"/>
                                View Original Text
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Original Text</DialogTitle>
                                <DialogDescription>
                                  This was the original text you submitted for sanitization.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="mt-4 max-h-[60vh] overflow-y-auto rounded-md border bg-muted/50 p-4">
                                <p className="text-sm text-foreground whitespace-pre-wrap">{rawText}</p>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </CardContent>
                      </Card>
                    </TabsContent>
                    <TabsContent value="tool">
                      <Card className="mt-2">
                        <CardContent className="p-6 text-center">
                          <p className="text-sm text-muted-foreground">
                            AI selected the following tool:
                          </p>
                          <p className="text-lg font-semibold text-primary font-mono mt-2 bg-accent/50 rounded-md px-4 py-2 inline-block">
                            {result.toolUsed}
                          </p>
                        </CardContent>
                      </Card>
                    </TabsContent>
                  </Tabs>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
