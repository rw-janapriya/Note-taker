#!/bin/bash

echo "Resetting previous Virtual Microphone via PulseAudio..."

# Remove Any Existing VirtualMicSink, VirtualMic, and loopbacks FIRST
if pactl list sinks short | grep -q "VirtualMicSink"; then
    echo "Found existing VirtualMicSink, cleaning it up..."
    pactl list modules short | awk '/module-loopback/ {print $1}' | while read -r module_id; do pactl unload-module "$module_id" 2>/dev/null; done
    pactl list modules short | awk '/module-remap-source/ {print $1}' | while read -r module_id; do pactl unload-module "$module_id" 2>/dev/null; done
    pactl list modules short | awk '/module-null-sink/ {print $1}' | while read -r module_id; do pactl unload-module "$module_id" 2>/dev/null; done
fi

# Give PulseAudio time to fall back to the real hardware default devices
sleep 2

# Get the default physical sink (speaker)
DEFAULT_SINK=$(pactl get-default-sink)
echo "Real physical sink detected: $DEFAULT_SINK"

# Get the default physical source (mic)
DEFAULT_SOURCE=$(pactl get-default-source)
echo "Real physical source detected: $DEFAULT_SOURCE"

# Create the null sink acting as our Virtual Mic mixer
echo "Loading new null sink..."
pactl load-module module-null-sink sink_name=VirtualMicSink sink_properties=device.description="Virtual_Mixer_Sink"

sleep 1

# Route the REAL mic into the VirtualMicSink
echo "Routing real microphone to VirtualMicSink..."
pactl load-module module-loopback source="$DEFAULT_SOURCE" sink=VirtualMicSink || echo "Warning: Could not loopback microphone."

# Route the system output (speaker's monitor) into the VirtualMicSink
echo "Routing system audio to VirtualMicSink..."
pactl load-module module-loopback source="${DEFAULT_SINK}.monitor" sink=VirtualMicSink || echo "Warning: Could not loopback system audio."

# IMPORTANT FIX: Chrome sometimes blocks RAW ".monitor" sources.
# We use module-remap-source to clone the monitor into a normal "Microphone" interface.
echo "Remapping to look like a standard microphone..."
pactl load-module module-remap-source master=VirtualMicSink.monitor source_name=VirtualMic source_properties=device.description="Virtual_Microphone_Input"

# Expose the remapped standard source as the default recording source
echo "Setting VirtualMic as default source..."
pactl set-default-source VirtualMic

echo "Virtual Microphone setup complete! Chrome should now safely accept 'Virtual_Microphone_Input'."
