import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../services/supabase';
import {
  Users,
  UserPlus,
  Search,
  MapPin,
  Building2,
  Building,
  Phone,
  Mail,
  FileText,
  Check,
  X,
  Printer,
  Eye,
  Download,
  Filter,
  ShieldCheck,
  ChevronRight,
  RefreshCw,
  Award,
  Plus,
  Calendar,
  AlertCircle,
  Loader2,
  Clock,
  CheckCircle2,
  Tag,
  LayoutGrid,
  Table as TableIcon,
  MessageCircle,
  ExternalLink,
  ChevronDown,
  UserCheck,
  Sparkles,
  FileSpreadsheet,
  FileUp,
  Upload,
  FileCheck,
  HelpCircle,
  Trash2,
  AlertTriangle,
  Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import MembershipFormPDF from '../../../components/MembershipFormPDF';

const MAHARASHTRA_DISTRICTS = [
  'Ahilyanagar', 'Akola', 'Amravati', 'Beed', 'Bhandara', 'Buldhana',
  'Chandrapur', 'Chhatrapati Sambhajinagar', 'Dharashiv', 'Dhule', 'Gadchiroli',
  'Gondia', 'Hingoli', 'Jalgaon', 'Jalna', 'Kolhapur', 'Latur',
  'Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Nanded', 'Nandurbar',
  'Nashik', 'Navi Mumbai', 'Palghar', 'Parbhani', 'Pune', 'Raigad',
  'Ratnagiri', 'Sangli', 'Satara', 'Sindhudurg', 'Solapur', 'Thane',
  'Wardha', 'Washim', 'Yavatmal'
];

const EMPTY_ARRAY = [];

const MembersSection = ({ members = EMPTY_ARRAY, pending = EMPTY_ARRAY, refresh, lockedDistrict = '' }) => {
  const normalizedLockedDistrict = (lockedDistrict || '').trim();
  const [activeSubTab, setActiveSubTab] = useState('all'); // 'all' | 'approved' | 'pending' | 'districts'
  const [selectedDistrict, setSelectedDistrict] = useState(normalizedLockedDistrict || 'all');
  const [expandedDistricts, setExpandedDistricts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 50;

  const toggleDistrictExpand = (dist) => {
    setExpandedDistricts((prev) => ({
      ...prev,
      [dist]: !prev[dist],
    }));
  };
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'
  const [viewingReg, setViewingReg] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [savingMember, setSavingMember] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Bulk Excel Import States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importDistrict, setImportDistrict] = useState(normalizedLockedDistrict || 'Kolhapur');
  const [importFile, setImportFile] = useState(null);
  const [importPreviewData, setImportPreviewData] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');

  // Local state for all members in case parent is syncing
  const [localMembers, setLocalMembers] = useState(members);
  const [loadingLocal, setLoadingLocal] = useState(false);

  const printRef = useRef();

  useEffect(() => {
    if (normalizedLockedDistrict) {
      setSelectedDistrict(normalizedLockedDistrict);
      setImportDistrict(normalizedLockedDistrict);
    }
    if (members && members.length > 0) {
      setLocalMembers(members);
    } else {
      fetchMembersLocal();
    }
  }, [members, normalizedLockedDistrict]);

  const fetchMembersLocal = async () => {
    setLoadingLocal(true);
    try {
      const pageSize = 1000;
      const seen = new Map();
      let from = 0;
      while (true) {
        let query = supabase
          .from('registrations')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, from + pageSize - 1);

        if (normalizedLockedDistrict) {
          query = query.ilike('district', normalizedLockedDistrict);
        }

        const { data: batch, error } = await query;

        if (error) throw error;
        if (!batch || batch.length === 0) break;
        for (const row of batch) {
          if (row?.id && !seen.has(row.id)) seen.set(row.id, row);
        }
        if (batch.length < pageSize) break;
        from += pageSize;
      }
      const data = Array.from(seen.values());
      const normalized = (data || []).map((reg) => ({
        ...reg,
        fullName:
          reg.fullName ||
          reg.full_name ||
          [reg.firstName || reg.first_name, reg.fatherName || reg.father_name, reg.surname || reg.last_name]
            .filter(Boolean)
            .join(' '),
        firstName: reg.firstName || reg.first_name,
        fatherName: reg.fatherName || reg.father_name,
        motherName: reg.motherName || reg.mother_name,
        surname: reg.surname || reg.last_name,
        phone: reg.phone || reg.mobile || reg.phone_number,
        officePhone: reg.officePhone || reg.office_phone,
        dob: reg.dob || reg.date_of_birth,
        registrationNo: reg.registrationNo || reg.registration_no,
        membershipId: reg.membershipId || reg.membership_id || reg.registration_no || reg.registrationNo,
        organization: reg.organization || reg.lab_name,
        address: reg.address || reg.lab_address,
        pincode: reg.pincode || reg.pin_code,
        district: reg.district || 'Unassigned',
        taluka: reg.taluka || '',
        city: reg.city || '',
        qualification: reg.qualification || '',
        profilePhoto: reg.profilePhoto || reg.profile_photo || reg.photo_url,
        status: reg.status || 'pending',
        memberType: reg.member_type || reg.memberType || (reg.membership_id ? 'old' : 'new'),
        approvedAt: reg.approvedAt || reg.approved_at,
        createdAt: reg.createdAt || reg.created_at,
      }));
      setLocalMembers(normalized);
    } catch (err) {
      console.error('[fetchMembersLocal]', err);
    } finally {
      setLoadingLocal(false);
    }
  };

  // Initial Add Old Member form state
  const initialFormState = {
    membershipId: '',
    firstName: '',
    fatherName: '',
    surname: '',
    phone: '',
    email: '',
    district: normalizedLockedDistrict || 'Kolhapur',
    customDistrict: '',
    taluka: '',
    city: '',
    organization: '',
    qualification: 'DMLT',
    experience: '',
    address: '',
    pincode: '',
    dob: '',
    profilePhoto: '',
    memberType: 'old',
    status: 'approved',
  };
  const [formData, setFormData] = useState(initialFormState);

  // Approve / Reject Handler
  const handleAction = async (id, status) => {
    try {
      const updatePayload =
        status === 'approved'
          ? { status, approved_at: new Date().toISOString() }
          : { status };

      let { error } = await supabase
        .from('registrations')
        .update(updatePayload)
        .eq('id', id);

      if (error && status === 'approved') {
        const fallback = await supabase
          .from('registrations')
          .update({ status })
          .eq('id', id);
        error = fallback.error;
      }

      if (error) throw error;
      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('Error updating registration status:', err);
      alert('Failed to update registration status. Please try again.');
    }
  };

  // --- Member Deletion & Bulk ID Edit States & Handlers ---
  const [memberToDelete, setMemberToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [isBulkEditIds, setIsBulkEditIds] = useState(false);
  const [editedMemberIds, setEditedMemberIds] = useState({});
  const [savingBulkIds, setSavingBulkIds] = useState(false);

  // --- Bulk Add Members Modal States & Handlers ---
  const createEmptyBulkRow = () => ({
    membershipId: '',
    fullName: '',
    phone: '',
    organization: '',
    taluka: '',
  });
  const [isBulkAddModalOpen, setIsBulkAddModalOpen] = useState(false);
  const [bulkAddDistrict, setBulkAddDistrict] = useState(normalizedLockedDistrict || 'Kolhapur');
  const [bulkAddRows, setBulkAddRows] = useState(() => Array.from({ length: 5 }, createEmptyBulkRow));
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [bulkPasteColumn, setBulkPasteColumn] = useState('all'); // 'all' | 'membershipId' | 'fullName' | 'phone' | 'organization' | 'taluka'
  const [bulkAddSaving, setBulkAddSaving] = useState(false);
  const [bulkAddError, setBulkAddError] = useState('');
  const [bulkAddSuccess, setBulkAddSuccess] = useState('');

  const handleParseBulkPaste = () => {
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    if (bulkPasteColumn !== 'all') {
      setBulkAddRows((prev) => {
        const next = prev.map((r) => ({ ...r }));
        while (next.length < lines.length) {
          next.push(createEmptyBulkRow());
        }
        lines.forEach((val, idx) => {
          next[idx][bulkPasteColumn] = val;
        });
        return next;
      });
    } else {
      const parsed = lines.map((line) => {
        const parts = line.includes('\t')
          ? line.split('\t')
          : line.includes('|')
          ? line.split('|')
          : line.split(',');
        return {
          membershipId: (parts[0] || '').trim(),
          fullName: (parts[1] || '').trim(),
          phone: (parts[2] || '').trim(),
          organization: (parts[3] || '').trim(),
          taluka: (parts[4] || '').trim(),
        };
      });
      setBulkAddRows(parsed);
    }
    setBulkPasteText('');
    setBulkAddError('');
  };

  const handleBulkAddSave = async (e) => {
    e.preventDefault();
    setBulkAddError('');
    setBulkAddSuccess('');

    const targetDistrict = (normalizedLockedDistrict || bulkAddDistrict || '').trim();
    if (!targetDistrict) {
      setBulkAddError('Please select a District.');
      return;
    }

    const nonEmptyRows = bulkAddRows.filter(
      (r) => r.membershipId.trim() || r.fullName.trim() || r.phone.trim() || r.organization.trim()
    );

    if (nonEmptyRows.length === 0) {
      setBulkAddError('Please enter at least one member with Member ID and Full Name.');
      return;
    }

    const invalidIdx = nonEmptyRows.findIndex((r) => !r.membershipId.trim() || !r.fullName.trim());
    if (invalidIdx !== -1) {
      setBulkAddError(`Row ${invalidIdx + 1}: Both Member ID and Full Name are required.`);
      return;
    }

    setBulkAddSaving(true);
    try {
      // Check existing names & Member IDs in database + within this batch
      const existingNames = new Set(
        localMembers
          .map((m) => (m.fullName || '').trim().replace(/\s+/g, ' ').toLowerCase())
          .filter(Boolean)
      );
      const existingIds = new Set(
        localMembers
          .flatMap((m) => [
            (m.membershipId || '').trim().toLowerCase(),
            (m.registrationNo || '').trim().toLowerCase(),
          ])
          .filter(Boolean)
      );

      const skippedNames = [];
      const uniqueRows = [];
      for (const r of nonEmptyRows) {
        const cleanName = r.fullName.trim().replace(/\s+/g, ' ');
        const cleanId = r.membershipId.trim();
        const nameKey = cleanName.toLowerCase();
        const idKey = cleanId.toLowerCase();

        if (existingNames.has(nameKey) || existingIds.has(idKey)) {
          skippedNames.push(cleanName);
          continue;
        }
        existingNames.add(nameKey);
        existingIds.add(idKey);
        uniqueRows.push(r);
      }

      if (uniqueRows.length === 0) {
        setBulkAddError(
          `सर्व ${skippedNames.length} नावे / Member ID आधीच यादीत आहेत (Duplicate). नवीन सदस्य नाही.`
        );
        setBulkAddSaving(false);
        return;
      }

      const nowIso = new Date().toISOString();
      const records = uniqueRows.map((r) => {
        const memId = r.membershipId.trim();
        const fullName = r.fullName.trim().replace(/\s+/g, ' ');
        const nameParts = fullName.split(' ');
        const firstName = nameParts[0] || fullName;
        const surname = nameParts.length > 1 ? nameParts[nameParts.length - 1] : null;
        return {
          full_name: fullName,
          first_name: firstName,
          surname,
          phone: r.phone.trim() || null,
          district: targetDistrict,
          city: targetDistrict,
          taluka: r.taluka.trim() || null,
          organization: r.organization.trim() || null,
          registration_no: memId,
          membership_id: memId,
          status: 'approved',
          approved_at: nowIso,
          created_at: nowIso,
        };
      });

      const chunkSize = 50;
      for (let i = 0; i < records.length; i += chunkSize) {
        let chunk = records.slice(i, i + chunkSize);
        let lastErr = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          const { error } = await supabase.from('registrations').insert(chunk);
          if (!error) {
            lastErr = null;
            break;
          }
          lastErr = error;
          const msg = error.message || '';
          const match = msg.match(/'([^']+)' column/) || msg.match(/column "([^"]+)" of relation/);
          const colToDrop = match?.[1];
          if (colToDrop && chunk.some((row) => row[colToDrop] !== undefined)) {
            chunk = chunk.map((row) => {
              const copy = { ...row };
              delete copy[colToDrop];
              return copy;
            });
            continue;
          }
          break;
        }
        if (lastErr) throw lastErr;
      }

      const skippedMsg =
        skippedNames.length > 0
          ? ` (${skippedNames.length} duplicate skipped: ${skippedNames.slice(0, 3).join(', ')}${skippedNames.length > 3 ? '...' : ''})`
          : '';
      setBulkAddSuccess(`${records.length} members added to ${targetDistrict} successfully!${skippedMsg}`);
      if (refresh) refresh();
      fetchMembersLocal();
      setTimeout(() => {
        setIsBulkAddModalOpen(false);
        setBulkAddRows(Array.from({ length: 5 }, createEmptyBulkRow));
        setBulkAddSuccess('');
      }, 1800);
    } catch (err) {
      console.error('[handleBulkAddSave] Error:', err);
      setBulkAddError(err.message || 'Failed to add members in bulk.');
    } finally {
      setBulkAddSaving(false);
    }
  };

  const handleSaveBulkIds = async () => {
    const entries = Object.entries(editedMemberIds).filter(
      ([, val]) => (val || '').trim().length > 0
    );
    if (entries.length === 0) {
      setIsBulkEditIds(false);
      setEditedMemberIds({});
      return;
    }

    setSavingBulkIds(true);
    try {
      await Promise.all(
        entries.map(async ([memberId, newIdRaw]) => {
          const cleanId = newIdRaw.trim();
          const { error } = await supabase
            .from('registrations')
            .update({
              membership_id: cleanId,
              registration_no: cleanId,
            })
            .eq('id', memberId);
          if (error) throw error;
        })
      );

      setIsBulkEditIds(false);
      setEditedMemberIds({});
      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('[handleSaveBulkIds] Error:', err);
      alert('Failed to update some Member IDs: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingBulkIds(false);
    }
  };

  // Single Member Delete
  const handleDeleteMember = async (member) => {
    if (!member || !member.id) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('registrations')
        .delete()
        .eq('id', member.id);

      if (error) throw error;

      if (viewingReg?.id === member.id) {
        setViewingReg(null);
      }
      setSelectedMemberIds((prev) => prev.filter((id) => id !== member.id));
      setMemberToDelete(null);

      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('[handleDeleteMember] Error:', err);
      alert('Failed to delete member: ' + (err.message || 'Unknown error'));
    } finally {
      setDeleting(false);
    }
  };

  // Bulk Selected Members Delete
  const handleBulkDelete = async () => {
    if (!selectedMemberIds || selectedMemberIds.length === 0) return;
    setDeleting(true);
    try {
      const chunkSize = 50;
      for (let i = 0; i < selectedMemberIds.length; i += chunkSize) {
        const chunk = selectedMemberIds.slice(i, i + chunkSize);
        const { error } = await supabase
          .from('registrations')
          .delete()
          .in('id', chunk);

        if (error) throw error;
      }

      setLocalMembers((prev) => prev.filter((m) => !selectedMemberIds.includes(m.id)));
      if (viewingReg && selectedMemberIds.includes(viewingReg.id)) {
        setViewingReg(null);
      }
      setSelectedMemberIds([]);
      setIsBulkDeleteModalOpen(false);

      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('[handleBulkDelete] Error:', err);
      alert('Failed to delete selected members: ' + (err.message || 'Unknown error'));
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedMemberIds.length === filteredMembers.length && filteredMembers.length > 0) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(filteredMembers.map((m) => m.id));
    }
  };

  const toggleSelectMember = (id) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openEditMember = (reg) => {
    const parts = (reg.fullName || '').trim().split(/\s+/).filter(Boolean);
    const fName = reg.firstName || parts[0] || '';
    const sName = reg.surname || (parts.length >= 2 ? parts[parts.length - 1] : '');
    const mName =
      reg.fatherName || (parts.length >= 3 ? parts.slice(1, parts.length - 1).join(' ') : '');
    const dist = reg.district && MAHARASHTRA_DISTRICTS.includes(reg.district) ? reg.district : 'Other';

    setFormError('');
    setFormSuccess('');
    setEditingMemberId(reg.id);
    setFormData({
      membershipId: reg.membershipId || reg.registrationNo || '',
      firstName: fName,
      fatherName: mName,
      surname: sName,
      phone: reg.phone || '',
      email: reg.email || '',
      district: dist,
      customDistrict: dist === 'Other' ? (reg.district || '') : '',
      taluka: reg.taluka || '',
      city: reg.city || '',
      organization: reg.organization || '',
      qualification: reg.qualification || '',
      experience: reg.experience || '',
      address: reg.address || '',
      pincode: reg.pincode || '',
      dob: reg.dob ? String(reg.dob).slice(0, 10) : '',
      profilePhoto: reg.profilePhoto || '',
      memberType: reg.memberType || 'old',
      status: reg.status || 'approved',
    });
    setIsAddModalOpen(true);
  };

  // Add or Edit Member handler
  const handleAddOldMember = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    const memId = formData.membershipId.trim();
    const fName = formData.firstName.trim();
    const sName = formData.surname.trim();
    const phone = formData.phone.trim();
    const finalDistrict = normalizedLockedDistrict || (formData.district === 'Other' ? formData.customDistrict : formData.district).trim();

    if (!memId || !fName || !finalDistrict) {
      setFormError('Please fill in Member ID, First Name, and District.');
      return;
    }

    const candidateFullName = `${fName} ${formData.fatherName.trim()} ${sName}`.replace(/\s+/g, ' ').trim();
    if (!editingMemberId) {
      const nameKey = candidateFullName.toLowerCase();
      const idKey = memId.toLowerCase();
      const duplicate = localMembers.find((m) => {
        const mName = (m.fullName || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const mId1 = (m.membershipId || '').trim().toLowerCase();
        const mId2 = (m.registrationNo || '').trim().toLowerCase();
        return mName === nameKey || mId1 === idKey || mId2 === idKey;
      });
      if (duplicate) {
        setFormError(
          `Duplicate Entry: "${duplicate.fullName}" (ID: ${duplicate.membershipId || duplicate.registrationNo}) आधीच नोंदवलेला आहे!`
        );
        return;
      }
    }

    setSavingMember(true);
    try {
      const fullName = `${fName} ${formData.fatherName.trim()} ${sName}`.replace(/\s+/g, ' ').trim();

      const memberPayload = {
        full_name: fullName,
        first_name: fName,
        father_name: formData.fatherName.trim() || null,
        surname: sName || null,
        phone: phone || null,
        email: formData.email.trim() || null,
        district: finalDistrict,
        taluka: formData.taluka.trim() || null,
        city: formData.city.trim() || finalDistrict,
        organization: formData.organization.trim() || null,
        qualification: formData.qualification.trim() || null,
        experience: formData.experience.trim() || null,
        address: formData.address.trim() || null,
        pincode: formData.pincode.trim() || null,
        dob: formData.dob || null,
        profile_photo: formData.profilePhoto.trim() || null,
        registration_no: memId,
        membership_id: memId,
      };

      if (!editingMemberId) {
        memberPayload.status = 'approved';
        memberPayload.member_type = normalizedLockedDistrict ? 'district_admin' : 'old';
        memberPayload.approved_at = new Date().toISOString();
        memberPayload.created_at = new Date().toISOString();
      }

      let lastErr = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const { error: dbErr } = editingMemberId
          ? await supabase.from('registrations').update(memberPayload).eq('id', editingMemberId)
          : await supabase.from('registrations').insert([memberPayload]);
        if (!dbErr) {
          lastErr = null;
          break;
        }
        lastErr = dbErr;
        const msg = dbErr.message || '';
        const match = msg.match(/'([^']+)' column/) || msg.match(/column "([^"]+)" of relation/);
        const colToDrop = match?.[1];
        if (colToDrop && memberPayload[colToDrop] !== undefined) {
          delete memberPayload[colToDrop];
          continue;
        }
        break;
      }

      if (lastErr) throw lastErr;

      // Also sync updated phone number to any existing event registrations for this member
      if (editingMemberId && phone) {
        await supabase
          .from('event_registrations')
          .update({ phone, updated_at: new Date().toISOString() })
          .or(`member_registration_id.eq.${editingMemberId},member_id.eq.${memId}`)
          .then(() => {})
          .catch(() => {});
      }

      setFormSuccess(
        editingMemberId
          ? `Member ${fullName} (${memId}) updated successfully!`
          : `Old Member ${fullName} (${memId}) added successfully!`
      );
      setTimeout(() => {
        setIsAddModalOpen(false);
        setEditingMemberId(null);
        setFormData(initialFormState);
        setFormSuccess('');
      }, 1000);

      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('[handleAddOldMember] Error:', err);
      setFormError(err.message || 'Failed to add old member. Please try again.');
    } finally {
      setSavingMember(false);
    }
  };

  // Print PDF
  const handlePrint = () => {
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        body * { visibility: hidden; }
        .print-container, .print-container * { visibility: visible; }
        .print-container { position: absolute; left: 0; top: 0; width: 100%; }
        @page { size: A4; margin: 0; }
      }
    `;
    document.head.appendChild(style);
    window.print();
    document.head.removeChild(style);
  };

  // --- Bulk Excel Import Helpers (Strict matching with ACLAP District Excel Format) ---
  const normalizeExcelRow = (row, defaultDistrict) => {
    const getVal = (...keys) => {
      for (const k of keys) {
        const cleanK = k.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
        if (!cleanK) continue;
        for (const rowKey of Object.keys(row)) {
          const cleanRowKey = rowKey.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
          if (!cleanRowKey) continue;
          if (cleanRowKey === cleanK) {
            const v = row[rowKey];
            return v !== undefined && v !== null ? String(v).trim() : '';
          }
        }
      }
      return '';
    };

    const isNoiseValue = (val) => {
      if (!val) return true;
      const lower = String(val).trim().toLowerCase();
      return [
        'eligible', 'not eligible', 'male', 'female', 'yes', 'no',
        'na', 'n/a', 'n.a', 'n.a.', '-', '--', 'nil', 'none', 'null', 'blank', '0'
      ].includes(lower);
    };

    // 1. Membership ID / Registration Number
    const memberId = getVal(
      'membership no', 'membershipno', 'membership_no', 'membership id', 'member id',
      'member', 'member no', 'mem no',
      'registration no', 'reg no', 'membership_id', 'registration_no',
      'सदस्यता क्रमांक', 'नोंदणी क्रमांक'
    );

    // 2. Full Name & Parts
    let fullName = getVal(
      'name', 'fullname', 'full name', 'name and address', 'name & address', 'name address',
      'member name', 'candidate name',
      'applicant name', 'practitioner name', 'owner name', 'lab owner', 'dr name',
      'नाव', 'सभासदाचे नाव', 'पूर्ण नाव'
    );
    if (!fullName) {
      // Fallback: find any header containing "name" (excluding father/lab/district/first/last/surname)
      for (const rowKey of Object.keys(row)) {
        const lowerKey = rowKey.toLowerCase();
        if (
          lowerKey.includes('name') &&
          !lowerKey.includes('father') &&
          !lowerKey.includes('lab') &&
          !lowerKey.includes('district') &&
          !lowerKey.includes('first') &&
          !lowerKey.includes('last') &&
          !lowerKey.includes('sur')
        ) {
          const v = row[rowKey];
          if (v && String(v).trim()) {
            fullName = String(v).trim();
            break;
          }
        }
      }
    }
    let firstName = getVal('first name', 'firstname', 'पहिले नाव');
    let fatherName = getVal('father name', 'fathername', 'middle name', 'वडिलांचे नाव');
    let surname = getVal('surname', 'last name', 'lastname', 'आडनाव');

    if (fullName) {
      const parts = fullName.trim().split(/\s+/);
      if (!firstName && parts.length === 1) {
        firstName = parts[0];
      } else if (!firstName && parts.length === 2) {
        firstName = parts[0];
        surname = parts[1];
      } else if (!firstName && parts.length >= 3) {
        firstName = parts[0];
        fatherName = parts[1];
        surname = parts.slice(2).join(' ');
      }
    } else if (firstName || surname) {
      fullName = [firstName, fatherName, surname].filter(Boolean).join(' ');
    }

    // 3. Mobile / Number (must be a valid 10-digit phone number, never 2-digit Age)
    const extractValidPhone = (raw) => {
      if (!raw) return '';
      const digits = String(raw).replace(/\D/g, '');
      if (digits.length >= 10) {
        const last10 = digits.slice(-10);
        if (/^[6-9]\d{9}$/.test(last10)) return last10;
        return last10;
      }
      return '';
    };

    const phoneRaw = getVal('number', 'mobilenumber', 'mobile', 'mobile no', 'phone', 'phonenumber', 'phone no', 'contact', 'contact no', 'मोबाईल', 'मोबाईल क्र');
    let phone = extractValidPhone(phoneRaw);
    if (!phone && !phoneRaw) {
      // Fallback: scan row values for a 10-digit Indian mobile number (ignoring Membership ID)
      for (const [k, val] of Object.entries(row)) {
        const keyLower = k.toLowerCase();
        if (keyLower.includes('member') || keyLower.includes('reg') || keyLower.includes('sr')) continue;
        const candidate = String(val || '').replace(/\D/g, '');
        if (candidate.length >= 10 && candidate.length <= 12) {
          const last10 = candidate.slice(-10);
          if (/^[6-9]\d{9}$/.test(last10)) {
            phone = last10;
            break;
          }
        }
      }
    }

    // 4. Gmail / Email (must be a valid email address)
    const emailRaw = getVal('gmail', 'email', 'emailid', 'mail', 'email address', 'ईमेल');
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : null;

    // 5. Territory & Address
    const resolveDistrictName = (raw) => {
      if (!raw || isNoiseValue(raw)) return '';
      const clean = String(raw).trim();
      const lower = clean.toLowerCase();
      if (lower === 'ahmednagar' || lower === 'ahamadnagar' || lower === 'a.nagar' || lower === 'anagar') return 'Ahilyanagar';
      if (lower === 'osmanabad') return 'Dharashiv';
      if (lower === 'aurangabad') return 'Chhatrapati Sambhajinagar';
      if (lower.includes('navi mumbai') || lower === 'navimumbai') return 'Navi Mumbai';
      if (lower === 'mumbai') return 'Mumbai City';
      const exact = MAHARASHTRA_DISTRICTS.find((d) => d.toLowerCase() === lower);
      if (exact) return exact;
      const partial = MAHARASHTRA_DISTRICTS.find(
        (d) => lower.includes(d.toLowerCase()) || d.toLowerCase().includes(lower)
      );
      return partial || clean;
    };

    const rawRowDistrict = getVal('district', 'dist', 'district name', 'territory', 'chapter', 'जिल्हा');
    const resolvedRowDistrict = resolveDistrictName(rawRowDistrict);
    const rawAddress = getVal('add', 'address', 'full address', 'location', 'पत्ता');
    const rawCity = getVal('city', 'village', 'गाव', 'शहर');
    const fallbackDistrictFromCityOrAddr = !resolvedRowDistrict
      ? resolveDistrictName(rawCity) || resolveDistrictName(rawAddress)
      : '';

    const detectedRowDistrict = resolvedRowDistrict || fallbackDistrictFromCityOrAddr || '';
    const finalDistrict =
      defaultDistrict === 'auto'
        ? detectedRowDistrict || 'Unassigned'
        : defaultDistrict || 'Kolhapur';

    const address = !isNoiseValue(rawAddress) ? rawAddress : finalDistrict;
    const rawTaluka = getVal('taluka', 'तालुका');
    const taluka = !isNoiseValue(rawTaluka) ? rawTaluka : '';
    const city = !isNoiseValue(rawCity) ? rawCity : finalDistrict;
    const rawPincode = getVal('pincode', 'pin code', 'pin', 'पिन कोड');
    const pincode = /^\d{6}$/.test(rawPincode) ? rawPincode : '';

    // 6. Professional & Metadata (leave blank if empty in Excel)
    const rawOrg = getVal('lab name', 'lab', 'laboratory', 'organization', 'company', 'लॅबचे नाव');
    const organization = !isNoiseValue(rawOrg) ? rawOrg : null;
    const rawQual = getVal('qualification', 'degree', 'शिक्षण');
    const qualification = !isNoiseValue(rawQual) ? rawQual : null;
    const gender = getVal('grander', 'gender', 'sex', 'लिंग');
    const age = getVal('age', 'वय');
    const validUpto = getVal('valid up to', 'validupto', 'valid', 'valid till', 'validity', 'expiry');
    const remark = getVal('remark', 'remarks', 'note', 'शेरा');

    const cleanFullName = !isNoiseValue(fullName) && !/^\d+$/.test(String(fullName || '').trim())
      ? String(fullName).trim()
      : '';

    return {
      membershipId: memberId || null,
      fullName: cleanFullName,
      firstName: firstName || (cleanFullName ? cleanFullName.split(' ')[0] : null),
      fatherName: fatherName || null,
      surname: surname || null,
      phone: phone || null,
      email: email || null,
      district: finalDistrict,
      detectedRowDistrict,
      address: !isNoiseValue(rawAddress) ? rawAddress : null,
      taluka: taluka || null,
      city: !isNoiseValue(rawCity) ? rawCity : null,
      organization,
      qualification,
      pincode: pincode || null,
      gender: gender || null,
      age: age || null,
      validUpto: validUpto || null,
      remark: remark || null,
    };
  };

  const handleDistrictChangeForImport = (newDist) => {
    setImportDistrict(newDist);
    if (importPreviewData && importPreviewData.length > 0) {
      setImportPreviewData((prev) =>
        prev.map((item) => {
          const updatedDist =
            newDist === 'auto'
              ? item.detectedRowDistrict || 'Unassigned'
              : newDist;
          return {
            ...item,
            district: updatedDist,
            city: !item.city || item.city === item.district ? updatedDist : item.city,
            address: !item.address || item.address === item.district ? updatedDist : item.address,
          };
        })
      );
    }
  };

  // Browser-safe XLSX download helper (avoids Vite/Rolldown XLSX.writeFile interop issue)
  const downloadWorkbook = (wb, filename) => {
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Generates exact format matching user screenshot: KOLHAPUR.xlsx
  const handleDownloadSampleTemplate = () => {
    const target = importDistrict === 'auto' ? 'Kolhapur' : importDistrict || 'Kolhapur';
    const districtUpper = target.toUpperCase();

    // District code prefix for Membership No.
    let code = districtUpper.slice(0, 3);
    if (districtUpper === 'KOLHAPUR') code = 'KOP';
    else if (districtUpper.includes('MUMBAI')) code = 'MUM';
    else if (districtUpper === 'PUNE') code = 'PUN';
    else if (districtUpper === 'NAGPUR') code = 'NAG';
    else if (districtUpper === 'NASHIK') code = 'NAS';
    else if (districtUpper === 'AURANGABAD' || districtUpper === 'CHHATRAPATI') code = 'CSN';
    else if (districtUpper === 'SOLAPUR') code = 'SOL';
    else if (districtUpper === 'SATARA') code = 'SAT';
    else if (districtUpper === 'SANGLI') code = 'SAN';

    const sampleAoa = [
      [`${districtUpper} DISTRICT`, '', '', '', '', '', '', '', '', ''],
      ['SR.NO.', 'NAME', 'MEMBERSHIP NO.', 'VALID UP TO', 'AGE', 'GRANDER', 'ADD', 'NUMBER', 'GMAIL', 'REMARK'],
      [1, 'SAMIR H. MUJAWAR', `${code}/25007/2504001`, '31/12/2026', '36', 'MALE', `${target}`, '9876543210', 'samir.mujawer@gmail.com', 'Active Member'],
      [2, 'BAHUBALI B. BALANNAWAR', `${code}/25007/2504002`, '31/12/2026', '42', 'MALE', `${target}`, '9822001122', 'bahubali@gmail.com', 'Active Member'],
      [3, 'AMIT B. BONGALE', `${code}/25007/2504003`, '31/12/2026', '39', 'MALE', `${target}`, '9422003344', 'amit.bongale@gmail.com', 'Active Member'],
      [4, 'MOHIN I. NADAF', `${code}/25007/2504004`, '31/12/2026', '34', 'MALE', `${target}`, '9765432100', 'mohin.nadaf@gmail.com', 'Active Member'],
      [5, 'UMESH A. SANKPAL', `${code}/25007/2504005`, '31/12/2026', '45', 'MALE', `${target}`, '9823456789', 'umesh.sankpal@gmail.com', 'Active Member'],
      [6, 'VAIBHAV D. SANKPAL', `${code}/25007/2504006`, '31/12/2026', '31', 'MALE', `${target}`, '9922110022', 'vaibhav.sankpal@gmail.com', 'Active Member'],
      [7, 'ROUSAN B. GIRI', `${code}/25007/2504007`, '31/12/2026', '37', 'MALE', `${target}`, '9850123456', 'rousan.giri@gmail.com', 'Active Member'],
      [8, 'ROHAN A. RANGATE', `${code}/25007/2504008`, '31/12/2026', '29', 'MALE', `${target}`, '9890123456', 'rohan.rangate@gmail.com', 'Active Member'],
      [9, 'SHUBHAM V. KURALE', `${code}/25007/2504009`, '31/12/2026', '28', 'MALE', `${target}`, '9730123456', 'shubham.kurale@gmail.com', 'Active Member'],
      [10, 'BHARAT S. KADAM', `${code}/25007/2504010`, '31/12/2026', '50', 'MALE', `${target}`, '9421123456', 'bharat.kadam@gmail.com', 'Active Member'],
      [11, 'KISAN S. SUTAR', `${code}/25007/2504011`, '31/12/2026', '48', 'MALE', `${target}`, '9822345678', 'kisan.sutar@gmail.com', 'Active Member'],
      [12, 'VISHAL S. GIRMAL', `${code}/25007/2504012`, '31/12/2026', '33', 'MALE', `${target}`, '9970123456', 'vishal.girmal@gmail.com', 'Active Member'],
      [13, 'REKHA SNEHAL RAMCHANDRA', `${code}/25007/2508027`, '31/12/2026', '38', 'FEMALE', `${target}`, '9860123456', 'rekha.ramchandra@gmail.com', 'Active Member'],
      [14, 'PATIL SWATI PRADEEP', `${code}/25007/2504020`, '31/12/2026', '32', 'FEMALE', `${target}`, '9822987654', 'swati.patil@gmail.com', 'Active Member'],
      [15, 'SHERKHAN SHAHEED AMIRHAMJA', `${code}/25007/2506015`, '31/12/2026', '41', 'MALE', `${target}`, '9423123456', 'sherkhan@gmail.com', 'Active Member'],
    ];

    const ws = XLSX.utils.aoa_to_sheet(sampleAoa);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }];
    ws['!cols'] = [
      { wch: 8 },  // SR.NO.
      { wch: 32 }, // NAME
      { wch: 22 }, // MEMBERSHIP NO.
      { wch: 14 }, // VALID UP TO
      { wch: 8 },  // AGE
      { wch: 12 }, // GRANDER
      { wch: 24 }, // ADD
      { wch: 15 }, // NUMBER
      { wch: 28 }, // GMAIL
      { wch: 20 }, // REMARK
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    downloadWorkbook(wb, `${districtUpper}.xlsx`);
  };

  const handleExcelFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportFile(file);
    setImportError('');
    setImportSuccess('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });

        // Detect district from filename if needed
        let fileDetectedDist = '';
        if (file.name) {
          const cleanName = file.name.replace(/\.[^/.]+$/, '').trim().toLowerCase();
          const found = MAHARASHTRA_DISTRICTS.find(
            (d) => cleanName.includes(d.toLowerCase()) || d.toLowerCase().includes(cleanName)
          );
          if (found) fileDetectedDist = found;
        }

        const allNormalized = [];

        // Read only the first sheet (Sheet1) as requested
        const sheetsToRead = wb.SheetNames[0] ? [wb.SheetNames[0]] : [];

        for (const sName of sheetsToRead) {
          const ws = wb.Sheets[sName];
          if (!ws || !ws['!ref']) continue;

          const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
          if (!rows || rows.length === 0) continue;

          // Dynamically detect header row index (scanning first 10 rows)
          let headerRowIdx = -1;
          for (let i = 0; i < Math.min(rows.length, 10); i++) {
            const rowStr = (rows[i] || []).map((c) => String(c).toLowerCase().trim()).join(' ');
            if (
              (rowStr.includes('name') || rowStr.includes('नाव')) &&
              (rowStr.includes('member') || rowStr.includes('sr.no') || rowStr.includes('sr.') || rowStr.includes('number') || rowStr.includes('no.') || rowStr.includes('district') || rowStr.includes('mobile') || rowStr.includes('phone') || rowStr.includes('address'))
            ) {
              headerRowIdx = i;
              break;
            }
          }

          if (headerRowIdx === -1) {
            headerRowIdx = rows[0] && rows[0].length >= 3 ? 0 : 1;
          }

          // Detect district from banner row or sheet tab name
          let sheetDetectedDist = '';
          if (headerRowIdx > 0) {
            for (let i = 0; i < headerRowIdx; i++) {
              const text = (rows[i] || []).join(' ');
              const match = text.match(/([a-zA-Z\s]+)\s+DISTRICT/i);
              if (match) {
                const matchedName = match[1].trim();
                const found = MAHARASHTRA_DISTRICTS.find(
                  (d) => d.toLowerCase() === matchedName.toLowerCase()
                );
                if (found) sheetDetectedDist = found;
              }
            }
          }
          if (!sheetDetectedDist && sName) {
            const cleanSheet = sName.trim().toLowerCase();
            const foundSheet = MAHARASHTRA_DISTRICTS.find(
              (d) => cleanSheet === d.toLowerCase() || cleanSheet.includes(d.toLowerCase())
            );
            if (foundSheet) sheetDetectedDist = foundSheet;
          }

          const effectiveDistrict =
            importDistrict === 'auto'
              ? 'auto'
              : importDistrict || sheetDetectedDist || fileDetectedDist || 'Kolhapur';

          const rawHeaders = (rows[headerRowIdx] || []).map((h) => String(h || '').trim());

          for (let r = headerRowIdx + 1; r < rows.length; r++) {
            const row = rows[r];
            if (!row || row.length === 0 || row.every((c) => String(c || '').trim() === '')) continue;
            const rowObj = {};
            rawHeaders.forEach((h, colIdx) => {
              if (!h) return;
              rowObj[h] = row[colIdx] !== undefined ? String(row[colIdx]).trim() : '';
            });
            const norm = normalizeExcelRow(rowObj, effectiveDistrict);
            if (importDistrict === 'auto' && (!norm.district || norm.district === 'Unassigned') && (sheetDetectedDist || fileDetectedDist)) {
              norm.district = sheetDetectedDist || fileDetectedDist;
              norm.detectedRowDistrict = norm.district;
            }
            if (norm.fullName && norm.fullName.trim().length > 1) {
              allNormalized.push(norm);
            }
          }
        }

        if (allNormalized.length === 0) {
          setImportError('No valid member records found. Please ensure "NAME" column exists.');
          setImportPreviewData([]);
          return;
        }

        setImportPreviewData(allNormalized);
      } catch (err) {
        console.error('[handleExcelFileChange] Excel parsing error:', err);
        setImportError('Failed to parse Excel file. Please upload a valid .xlsx, .xls or .csv file.');
      }
    };
    reader.readAsBinaryString(file);
  };

  // Annotate preview rows with Duplicate Entry flags (same name anywhere in DB or in sheet)
  const importPreviewAnalysis = useMemo(() => {
    if (!importPreviewData || importPreviewData.length === 0) {
      return { rows: [], duplicateCount: 0, newCount: 0 };
    }

    const dbNameMap = new Map();
    const dbIdMap = new Map();
    for (const ex of localMembers) {
      const exName = (ex.fullName || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const exDist = (ex.district || 'Unassigned').trim();
      const exId = (ex.membershipId || ex.registrationNo || '').trim().toLowerCase();
      if (exName && !dbNameMap.has(exName)) dbNameMap.set(exName, exDist);
      if (exId && !exId.startsWith('old-') && !dbIdMap.has(exId)) dbIdMap.set(exId, exDist);
    }

    const seenInSheetName = new Set();
    const seenInSheetId = new Set();
    let duplicateCount = 0;

    const rows = importPreviewData.map((m, idx) => {
      const resolvedDist =
        importDistrict === 'auto'
          ? m.district || m.detectedRowDistrict || 'Unassigned'
          : importDistrict || m.district;
      const mName = (m.fullName || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const mId = (m.membershipId || '').trim().toLowerCase();

      let isDuplicate = false;
      let duplicateReason = '';

      if ((mName && seenInSheetName.has(mName)) || (mId && seenInSheetId.has(mId))) {
        isDuplicate = true;
        duplicateReason = 'Duplicate Entry (In Sheet)';
      } else if (mName && dbNameMap.has(mName)) {
        isDuplicate = true;
        duplicateReason = `Duplicate Entry (In ${dbNameMap.get(mName)})`;
      } else if (mId && dbIdMap.has(mId)) {
        isDuplicate = true;
        duplicateReason = `Duplicate Entry (ID in ${dbIdMap.get(mId)})`;
      }

      if (isDuplicate) {
        duplicateCount += 1;
      } else {
        if (mName) seenInSheetName.add(mName);
        if (mId) seenInSheetId.add(mId);
      }

      return {
        ...m,
        _rowIndex: idx + 1,
        district: resolvedDist,
        isDuplicate,
        duplicateReason,
      };
    });

    return {
      rows,
      duplicateCount,
      newCount: rows.length - duplicateCount,
    };
  }, [importPreviewData, importDistrict, localMembers]);

  const handleExecuteImport = async () => {
    if (importing) return;
    if (!importPreviewData || importPreviewData.length === 0) {
      setImportError('No valid member records found to import.');
      return;
    }

    setImporting(true);
    setImportError('');
    setImportSuccess('');

    try {
      const preSkipped = importPreviewAnalysis.duplicateCount;
      const filteredPreview = importPreviewAnalysis.rows.filter((r) => !r.isDuplicate);

      if (filteredPreview.length === 0) {
        throw new Error(`All ${preSkipped} rows are Duplicate Entries (already exist in ${importDistrict}).`);
      }

      const recordsToInsert = filteredPreview.map((m) => {
        const memId = (m.membershipId || `OLD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`).trim();
        const resolvedDist =
          importDistrict === 'auto'
            ? m.district || m.detectedRowDistrict || 'Unassigned'
            : importDistrict || m.district;
        return {
          full_name: m.fullName,
          first_name: m.firstName || null,
          father_name: m.fatherName || null,
          surname: m.surname || null,
          phone: m.phone || null,
          email: m.email || null,
          district: resolvedDist,
          taluka: m.taluka || null,
          city: m.city || resolvedDist,
          organization: m.organization || null,
          qualification: m.qualification || null,
          address: m.address || null,
          pincode: m.pincode || null,
          registration_no: memId,
          membership_id: memId,
          status: 'approved',
          approved_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        };
      });

      const chunkSize = 25;
      let totalInserted = 0;
      let skippedCount = preSkipped;

      for (let i = 0; i < recordsToInsert.length; i += chunkSize) {
        const chunk = recordsToInsert.slice(i, i + chunkSize);

        let lastErr = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          const { error: insErr } = await supabase.from('registrations').insert(chunk);
          if (!insErr) {
            lastErr = null;
            break;
          }
          lastErr = insErr;
          const msg = insErr.message || '';
          const match = msg.match(/'([^']+)' column/) || msg.match(/column "([^"]+)" of relation/);
          const colToDrop = match?.[1];
          if (colToDrop) {
            chunk.forEach((item) => delete item[colToDrop]);
            continue;
          }
          break;
        }

        if (!lastErr) {
          totalInserted += chunk.length;
        } else {
          // Chunk failed (e.g. duplicate ID or bad row) -> fall back to row-by-row insert so valid rows still succeed
          for (const row of chunk) {
            const { error: rowErr } = await supabase.from('registrations').insert([row]);
            if (!rowErr) {
              totalInserted += 1;
            } else {
              skippedCount += 1;
              console.warn('[handleExecuteImport] Skipped row:', row.full_name, row.registration_no, rowErr.message);
            }
          }
        }
        setImportProgress({ current: totalInserted + skippedCount, total: recordsToInsert.length });
      }

      if (totalInserted === 0 && skippedCount > 0) {
        throw new Error(`All ${skippedCount} rows were skipped (possible duplicate Member IDs or invalid data).`);
      }

      const targetLabel =
        importDistrict === 'auto'
          ? 'their respective districts'
          : `${importDistrict} district chapter`;

      setImportSuccess(
        skippedCount > 0
          ? `Imported ${totalInserted} members into ${targetLabel} (${skippedCount} duplicate/invalid skipped).`
          : `Successfully imported ${totalInserted} members into ${targetLabel}!`
      );
      setTimeout(() => {
        setIsImportModalOpen(false);
        setImportPreviewData([]);
        setImportFile(null);
        setImportSuccess('');
        setImportProgress({ current: 0, total: 0 });
      }, 1500);

      if (refresh) refresh();
      fetchMembersLocal();
    } catch (err) {
      console.error('[handleExecuteImport] Error:', err);
      setImportError(err.message || 'Failed to import members. Please check file format.');
    } finally {
      setImporting(false);
    }
  };

  // Derive all unique districts with member counts
  const districtCounts = useMemo(() => {
    const counts = {};
    localMembers.forEach((m) => {
      const d = (m.district || 'Unassigned').trim();
      counts[d] = (counts[d] || 0) + 1;
    });
    return counts;
  }, [localMembers]);

  const activeDistrictsList = useMemo(() => {
    return Object.keys(districtCounts).sort((a, b) => districtCounts[b] - districtCounts[a]);
  }, [districtCounts]);

  // Detect all duplicate Member IDs across ALL districts
  const duplicateIdGroups = useMemo(() => {
    const groups = new Map();
    for (const m of localMembers) {
      const rawId = (m.membershipId || m.registrationNo || '').trim();
      if (!rawId) continue;
      const key = rawId.toLowerCase();
      if (key === 'unassigned' || key === 'no-id' || key === '-') continue;
      if (!groups.has(key)) groups.set(key, { displayId: rawId, members: [] });
      groups.get(key).members.push(m);
    }
    return Array.from(groups.values())
      .filter((g) => g.members.length > 1)
      .sort((a, b) => b.members.length - a.members.length || a.displayId.localeCompare(b.displayId));
  }, [localMembers]);

  const duplicateIdKeySet = useMemo(
    () => new Set(duplicateIdGroups.map((g) => g.displayId.toLowerCase())),
    [duplicateIdGroups]
  );

  // Filtered members list
  const filteredMembers = useMemo(() => {
    return localMembers.filter((m) => {
      // 1. Tab Status Filter
      if (activeSubTab === 'approved' && m.status !== 'approved') return false;
      if (activeSubTab === 'pending' && m.status !== 'pending' && m.status !== 'verified') return false;
      if (activeSubTab === 'admin_added' && m.memberType !== 'district_admin') return false;
      if (activeSubTab === 'duplicate_ids') {
        const key = (m.membershipId || m.registrationNo || '').trim().toLowerCase();
        if (!duplicateIdKeySet.has(key)) return false;
      }

      // 2. District Filter
      const effectiveDistrict = normalizedLockedDistrict || selectedDistrict;
      if (effectiveDistrict !== 'all') {
        const mDist = (m.district || '').toLowerCase().trim();
        const selDist = effectiveDistrict.toLowerCase().trim();
        if (mDist !== selDist) return false;
      }

      // 3. Search Filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const full = (m.fullName || '').toLowerCase();
        const email = (m.email || '').toLowerCase();
        const phone = (m.phone || '').toLowerCase();
        const memId = (m.membershipId || m.registrationNo || '').toLowerCase();
        const org = (m.organization || '').toLowerCase();
        const dist = (m.district || '').toLowerCase();
        const taluka = (m.taluka || '').toLowerCase();
        const city = (m.city || '').toLowerCase();

        return (
          full.includes(term) ||
          email.includes(term) ||
          phone.includes(term) ||
          memId.includes(term) ||
          org.includes(term) ||
          dist.includes(term) ||
          taluka.includes(term) ||
          city.includes(term)
        );
      }

      return true;
    }).sort((a, b) =>
      (a.fullName || '').trim().localeCompare((b.fullName || '').trim(), undefined, {
        sensitivity: 'base',
      })
    );
  }, [localMembers, activeSubTab, selectedDistrict, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeSubTab, selectedDistrict, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMembers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMembers.slice(start, start + PAGE_SIZE);
  }, [filteredMembers, safePage]);

  // Export to proper District-wise Excel (.xlsx)
  const handleExportCSV = () => {
    if (filteredMembers.length === 0) {
      alert('No members to export.');
      return;
    }

    const buildSheetFromMembers = (list) => {
      const sorted = [...list].sort((a, b) => {
        const distCmp = (a.district || '').localeCompare(b.district || '', undefined, { sensitivity: 'base' });
        if (distCmp !== 0) return distCmp;
        return (a.fullName || '').localeCompare(b.fullName || '', undefined, { sensitivity: 'base' });
      });

      const headers = [
        'SR.NO.',
        'NAME',
        'MEMBERSHIP NO.',
        'DISTRICT',
        'TALUKA',
        'CITY',
        'LAB / ORGANIZATION',
        'NUMBER',
        'GMAIL',
        'QUALIFICATION',
        'STATUS',
      ];

      const aoa = [
        headers,
        ...sorted.map((m, idx) => [
          idx + 1,
          m.fullName || '',
          m.membershipId || m.registrationNo || '',
          m.district || '',
          m.taluka || '',
          m.city || '',
          m.organization || 'Clinical Laboratory',
          m.phone || '',
          m.email || '',
          m.qualification || 'DMLT',
          (m.status || '').toUpperCase(),
        ]),
      ];

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [
        { wch: 8 },
        { wch: 30 },
        { wch: 20 },
        { wch: 22 },
        { wch: 16 },
        { wch: 16 },
        { wch: 26 },
        { wch: 15 },
        { wch: 28 },
        { wch: 14 },
        { wch: 12 },
      ];
      return ws;
    };

    const wb = XLSX.utils.book_new();
    const mainSheetName = selectedDistrict === 'all' ? 'All Districts' : selectedDistrict.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, buildSheetFromMembers(filteredMembers), mainSheetName);

    // When exporting all districts, also add separate district-wise sheets
    if (selectedDistrict === 'all') {
      const byDist = new Map();
      for (const m of filteredMembers) {
        const d = (m.district || 'Unassigned').trim() || 'Unassigned';
        if (!byDist.has(d)) byDist.set(d, []);
        byDist.get(d).push(m);
      }
      const sortedDists = Array.from(byDist.keys()).sort((a, b) => a.localeCompare(b));
      for (const distName of sortedDists) {
        const safeTab = distName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'District';
        XLSX.utils.book_append_sheet(wb, buildSheetFromMembers(byDist.get(distName)), safeTab);
      }
    }

    const fileLabel = selectedDistrict === 'all' ? 'All_Districts' : selectedDistrict.replace(/\s+/g, '_');
    downloadWorkbook(wb, `ACLAP_Members_${fileLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const totalMembersCount = localMembers.length;
  const approvedCount = localMembers.filter((m) => m.status === 'approved').length;
  const pendingCount = localMembers.filter((m) => m.status === 'pending' || m.status === 'verified').length;
  const oldMembersCount = localMembers.filter((m) => m.memberType === 'old' || m.memberType === 'district_admin').length;
  const adminAddedCount = localMembers.filter((m) => m.memberType === 'district_admin').length;
  const approvalRate = totalMembersCount > 0 ? Math.round((approvedCount / totalMembersCount) * 100) : 100;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">

      {/* 1. Executive Command Header Card */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-7 shadow-sm">
        <div className={`flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-5 ${!normalizedLockedDistrict ? 'border-b border-slate-100 pb-6' : ''}`}>
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 border border-primary-200/70 text-primary-700 text-[10px] font-black uppercase tracking-widest whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-600 animate-pulse shrink-0" />
              <span>
                {normalizedLockedDistrict
                  ? `ACLAP Registry • ${normalizedLockedDistrict} District`
                  : 'ACLAP Registry • Maharashtra State Directory'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {normalizedLockedDistrict
                ? `${normalizedLockedDistrict} Member Directory`
                : 'Member Directory & Territory Registry'}
            </h1>

            <p className="text-slate-500 text-xs sm:text-sm font-medium">
              {normalizedLockedDistrict
                ? `Manage, add, and update verified ACLAP members in ${normalizedLockedDistrict} district.`
                : 'Verified clinical pathology practitioners, diagnostic lab owners, and active district chapter members.'}
            </p>
          </div>

          {/* Action Tools */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchMembersLocal}
              disabled={loadingLocal}
              className="px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 transition-all flex items-center gap-2 text-xs font-black"
              title="Refresh Members"
            >
              <RefreshCw size={14} className={loadingLocal ? 'animate-spin text-primary-600' : ''} />
              <span className="hidden sm:inline">Sync Data</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 transition-all flex items-center gap-2 text-xs font-black"
              title="Download District-wise Excel (.xlsx)"
            >
              <FileSpreadsheet size={14} className="text-emerald-600" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isBulkEditIds) {
                  setIsBulkEditIds(false);
                  setEditedMemberIds({});
                } else {
                  setViewMode('table');
                  setActiveSubTab((prev) => (prev === 'districts' ? 'all' : prev));
                  setEditedMemberIds({});
                  setIsBulkEditIds(true);
                }
              }}
              className={`px-3.5 py-2.5 rounded-xl border transition-all flex items-center gap-2 text-xs font-black shadow-sm active:scale-95 ${isBulkEditIds
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                }`}
              title="Edit all Member IDs in one go"
            >
              <Edit2 size={14} />
              <span>{isBulkEditIds ? 'Exit Edit IDs' : 'Edit All IDs (सर्व ID बदला)'}</span>
            </button>

            {/* Bulk Add Members Button (with District & Member IDs) */}
            <button
              type="button"
              onClick={() => {
                setBulkAddDistrict(normalizedLockedDistrict || (selectedDistrict !== 'all' ? selectedDistrict : 'Kolhapur'));
                setBulkAddRows(Array.from({ length: 5 }, createEmptyBulkRow));
                setBulkPasteText('');
                setBulkAddError('');
                setBulkAddSuccess('');
                setIsBulkAddModalOpen(true);
              }}
              className="px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl border border-indigo-200 transition-all flex items-center gap-2 text-xs font-black shadow-sm active:scale-95"
              title="Add multiple members at once by selecting district and Member IDs"
            >
              <Users size={15} className="text-indigo-600" />
              <span>Bulk Add (एकत्र जोडा)</span>
            </button>

            {/* Bulk Import Excel Button with District Selection */}
            <button
              type="button"
              onClick={() => {
                setImportDistrict(normalizedLockedDistrict || (selectedDistrict !== 'all' ? selectedDistrict : 'Kolhapur'));
                setImportFile(null);
                setImportPreviewData([]);
                setImportError('');
                setImportSuccess('');
                setImportProgress({ current: 0, total: 0 });
                setIsImportModalOpen(true);
              }}
              className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl border border-emerald-200 transition-all flex items-center gap-2 text-xs font-black shadow-sm active:scale-95"
              title="Import Members from Excel (.xlsx, .xls, .csv)"
            >
              <FileUp size={15} className="text-emerald-600" />
              <span>Import Excel (एक्सेल आयात)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError('');
                setFormSuccess('');
                setEditingMemberId(null);
                setFormData(initialFormState);
                setIsAddModalOpen(true);
              }}
              className="px-5 py-2.5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-primary-600/20 active:scale-95 transition-all"
            >
              <UserPlus size={16} />
              <span>+ Add Old Member (जुना सभासद जोडा)</span>
            </button>
          </div>
        </div>

        {/* 4 Smart KPI Telemetry Cards (shown in Super Admin; District Admin already has KPI cards above) */}
        {!normalizedLockedDistrict && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
            <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 shadow-sm">
                <Users size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Enrolled</p>
                <h4 className="text-xl sm:text-2xl font-black text-slate-900 font-mono leading-none mt-1">
                  {totalMembersCount} <span className="text-xs text-slate-400 font-bold">Members</span>
                </h4>
                <p className="text-[10px] text-slate-500 font-bold mt-1 truncate">
                  {oldMembersCount} Old / {totalMembersCount - oldMembersCount} Online
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0 shadow-sm">
                <ShieldCheck size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Active & Verified</p>
                <h4 className="text-xl sm:text-2xl font-black text-emerald-600 font-mono leading-none mt-1">
                  {approvedCount} <span className="text-xs text-slate-400 font-bold">({approvalRate}%)</span>
                </h4>
                <p className="text-[10px] text-emerald-600 font-bold mt-1 truncate">
                  Eligible for Event ID Check
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0 shadow-sm">
                <Clock size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Awaiting Review</p>
                <h4 className="text-xl sm:text-2xl font-black text-amber-600 font-mono leading-none mt-1">
                  {pendingCount} <span className="text-xs text-slate-400 font-bold">Queue</span>
                </h4>
                <p className="text-[10px] text-slate-500 font-bold mt-1 truncate">
                  {pendingCount > 0 ? 'Action required' : 'Zero backlog'}
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 shadow-sm">
                <MapPin size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Districts Active</p>
                <h4 className="text-xl sm:text-2xl font-black text-slate-900 font-mono leading-none mt-1">
                  {activeDistrictsList.length} <span className="text-xs text-slate-400 font-bold">/ 36</span>
                </h4>
                <p className="text-[10px] text-blue-600 font-bold mt-1 truncate">
                  {Math.round((activeDistrictsList.length / 36) * 100)}% Maharashtra Span
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Controls Deck: SubTabs + District Filter + Search Bar + View Mode Switcher */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

          {/* Sub-Tabs Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-2xl border border-slate-200/50">
            {[
              { id: 'all', label: 'All Members', count: totalMembersCount },
              { id: 'approved', label: 'Approved & Active', count: approvedCount },
              { id: 'pending', label: 'Pending Approvals', count: pendingCount },
              ...(!normalizedLockedDistrict
                ? [
                  { id: 'districts', label: 'District Directory', count: activeDistrictsList.length },
                  { id: 'admin_added', label: 'Admin Added (जिल्हा अ‍ॅडमिन)', count: adminAddedCount },
                  { id: 'duplicate_ids', label: 'Duplicate IDs (समान ID)', count: duplicateIdGroups.length },
                ]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${activeSubTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-900'
                  }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-2 py-0.2 rounded-full ${activeSubTab === tab.id ? 'bg-primary-100 text-primary-700 font-black' : 'bg-slate-200 text-slate-600'
                    }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Right Tools: District Select & View Mode Toggle */}
          <div className="flex items-center gap-3">
            {/* Maharashtra District Dropdown (locked for District Admin) */}
            {normalizedLockedDistrict ? (
              <div className="flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-xl px-3.5 py-1.5">
                <MapPin size={14} className="text-primary-600 shrink-0" />
                <span className="text-xs font-black text-primary-800">
                  {normalizedLockedDistrict} ({totalMembersCount})
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                <MapPin size={14} className="text-primary-600 shrink-0" />
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer pr-1"
                >
                  <option value="all">All Districts (सर्व जिल्हे) — {totalMembersCount}</option>
                  {activeDistrictsList.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist} ({districtCounts[dist]})
                    </option>
                  ))}
                  <option disabled>──────────</option>
                  {MAHARASHTRA_DISTRICTS.filter((d) => !districtCounts[d]).map((dist) => (
                    <option key={dist} value={dist}>
                      {dist} (0)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* View Mode Toggle (Table vs Cards) */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
                  }`}
                title="Dense Data Table View"
              >
                <TableIcon size={14} />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
                  }`}
                title="Cards Grid View"
              >
                <LayoutGrid size={14} />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Search Input & Quick District Chips */}
        <div className="space-y-3 pt-1">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search by Name, Member ID (LM-123), Mobile Number, Lab / Organization, District, or Taluka..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-10 pr-20 py-2.5 text-xs font-bold text-slate-900 placeholder-slate-400 focus:bg-white focus:border-primary-600 outline-none transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-black bg-slate-200 px-2 py-0.5 rounded-md"
              >
                Clear
              </button>
            )}
          </div>

          {/* Quick Active District Pill Scroller */}
          {!normalizedLockedDistrict && activeDistrictsList.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 custom-scrollbar text-[11px]">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0 mr-1 flex items-center gap-1">
                <Filter size={10} /> Territory:
              </span>
              <button
                onClick={() => setSelectedDistrict('all')}
                className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition-all ${selectedDistrict === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
              >
                All ({totalMembersCount})
              </button>
              {activeDistrictsList.map((dist) => (
                <button
                  key={dist}
                  onClick={() => setSelectedDistrict(dist)}
                  className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition-all flex items-center gap-1.5 ${selectedDistrict === dist
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  <MapPin size={10} />
                  <span>{dist}</span>
                  <span className={`text-[9px] px-1.5 py-0.2 rounded-full ${selectedDistrict === dist ? 'bg-primary-700 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                    {districtCounts[dist]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Main Directory Display */}
      {loadingLocal ? (
        <div className="bg-white border border-slate-200/90 rounded-3xl p-16 text-center shadow-sm">
          <Loader2 className="animate-spin text-primary-600 mx-auto mb-3" size={32} />
          <p className="text-xs font-black uppercase tracking-widest text-slate-400">Synchronizing Member Records...</p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-3xl p-16 text-center shadow-sm space-y-3">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
            <Users size={24} />
          </div>
          <h3 className="text-base font-black text-slate-900">No Members Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {searchTerm || selectedDistrict !== 'all'
              ? 'No member records match your active search filters. Try clearing filters or searching with another term.'
              : 'There are currently no registered members in the database. You can add old members using the button above.'}
          </p>
          {(searchTerm || selectedDistrict !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedDistrict('all');
                setActiveSubTab('all');
              }}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : activeSubTab === 'duplicate_ids' ? (
        /* Duplicate Member IDs Grouped View (Across All Districts) */
        (() => {
          const filteredIdSet = new Set(
            filteredMembers.map((m) => (m.membershipId || m.registrationNo || '').trim().toLowerCase())
          );
          const visibleGroups = duplicateIdGroups.filter((g) =>
            filteredIdSet.has(g.displayId.toLowerCase())
          );
          const totalAffected = visibleGroups.reduce((sum, g) => sum + g.members.length, 0);

          return (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <AlertCircle size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-rose-950">
                      {visibleGroups.length} Duplicate Member IDs Found ({totalAffected} Members)
                    </h3>
                    <p className="text-[11px] font-semibold text-rose-700">
                      कोणत्याही जिल्ह्यातील ज्या सभासदांचे Member ID एकसारखे आहेत, त्यांची संपूर्ण यादी खालीलप्रमाणे आहे. तुम्ही येथूनच Edit किंवा Delete करू शकता.
                    </p>
                  </div>
                </div>
              </div>

              {visibleGroups.map((group) => {
                const districtsInGroup = Array.from(
                  new Set(group.members.map((m) => (m.district || 'Unassigned').trim()))
                );
                return (
                  <div key={group.displayId} className="bg-white border border-rose-200/90 rounded-3xl overflow-hidden shadow-sm">
                    <div className="px-5 py-4 bg-rose-50/70 border-b border-rose-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-xl bg-rose-600 text-white font-mono font-black text-xs shadow-sm">
                          ID: {group.displayId}
                        </span>
                        <span className="text-xs font-black text-rose-900">
                          {group.members.length} Members Share This ID
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {districtsInGroup.map((d) => (
                          <span
                            key={d}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200 text-[10px] font-black uppercase"
                          >
                            <MapPin size={10} className="text-primary-600" /> {d}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="py-2.5 px-4">Member Name</th>
                            <th className="py-2.5 px-4">District</th>
                            <th className="py-2.5 px-4">Member ID</th>
                            <th className="py-2.5 px-4">Contact</th>
                            <th className="py-2.5 px-4">Lab / Org</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {group.members.map((reg) => (
                            <tr key={reg.id} className="hover:bg-slate-50/80">
                              <td className="py-3 px-4 font-black text-slate-900">
                                <span
                                  onClick={() => setViewingReg(reg)}
                                  className="cursor-pointer hover:text-primary-600"
                                >
                                  {reg.fullName}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black uppercase">
                                  <MapPin size={10} /> {reg.district || 'Unassigned'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-mono font-black text-[11px] text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
                                  {reg.membershipId || reg.registrationNo}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-600 font-semibold">
                                {reg.phone || '—'}
                              </td>
                              <td className="py-3 px-4 text-slate-600 font-semibold truncate max-w-[160px]">
                                {reg.organization || 'Diagnostic Lab'}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingReg(reg)}
                                    className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                                    title="View Dossier"
                                  >
                                    <FileText size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditMember(reg)}
                                    className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg"
                                    title="Edit Member / Change ID"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setMemberToDelete(reg)}
                                    className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg"
                                    title="Delete Member"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()
      ) : activeSubTab === 'districts' || activeSubTab === 'admin_added' ? (
        /* District-wise Grouped Dropdown View */
        <div className="space-y-4">
          {(selectedDistrict !== 'all' ? [selectedDistrict] : activeDistrictsList).map((dist) => {
            const distMembers = filteredMembers.filter(
              (m) => (m.district || '').toLowerCase() === dist.toLowerCase()
            );
            const isExpanded =
              selectedDistrict !== 'all' ||
              Boolean(searchTerm.trim()) ||
              Boolean(expandedDistricts[dist]);

            return (
              <div key={dist} className="bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-sm transition-all">
                <button
                  type="button"
                  onClick={() => toggleDistrictExpand(dist)}
                  className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center font-bold shrink-0">
                      <MapPin size={18} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 tracking-tight">{dist} District Chapter</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        {distMembers.length} Registered Practitioners
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-primary-50 text-primary-700 font-black text-xs rounded-xl border border-primary-200/60">
                      {distMembers.length} Members
                    </span>
                    <div className={`w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 transition-transform duration-200 ${isExpanded ? 'rotate-180 bg-primary-50 text-primary-600' : ''}`}>
                      <ChevronDown size={18} />
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-slate-100">
                    {distMembers.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium py-4 text-center">
                        No members found in {dist} matching the current filter.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                        {distMembers.map((member) => (
                          <div
                            key={member.id}
                            onClick={() => setViewingReg(member)}
                            className="p-3.5 bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-primary-400 rounded-2xl cursor-pointer hover:shadow-md transition-all space-y-1.5 group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono font-black text-[10px] rounded-md">
                                {member.membershipId || member.registrationNo || 'NO-ID'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${member.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                                  }`}
                              >
                                {member.status}
                              </span>
                            </div>
                            <h4 className="font-black text-xs text-slate-900 group-hover:text-primary-600 transition-colors truncate">
                              {member.fullName}
                            </h4>
                            <p className="text-[11px] font-semibold text-slate-500 truncate flex items-center gap-1.5">
                              <Building size={11} className="text-slate-400 shrink-0" />
                              {member.organization || 'Clinical Lab'}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                              <Phone size={11} className="text-slate-400 shrink-0" />
                              {member.phone || '—'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Bulk Edit Member IDs Action Bar */}
          {isBulkEditIds && viewMode === 'table' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 bg-amber-50/95 border border-amber-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm mb-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-amber-600 text-white font-mono font-black text-xs flex items-center justify-center shadow-sm">
                  {Object.keys(editedMemberIds).length}
                </span>
                <div>
                  <p className="text-xs font-black text-amber-950">
                    Bulk Edit Member IDs Mode ({Object.keys(editedMemberIds).length} Modified)
                  </p>
                  <p className="text-[10px] text-amber-700 font-semibold">
                    खालील टेबलमध्ये सर्व सभासदांचे Member ID बदला आणि एकाच वेळी Save All IDs वर क्लिक करा.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  disabled={savingBulkIds}
                  onClick={() => {
                    setIsBulkEditIds(false);
                    setEditedMemberIds({});
                  }}
                  className="px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-amber-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingBulkIds || Object.keys(editedMemberIds).length === 0}
                  onClick={handleSaveBulkIds}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                >
                  {savingBulkIds ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                  <span>{savingBulkIds ? 'Saving...' : `Save All IDs (${Object.keys(editedMemberIds).length})`}</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* Batch Selection Action Bar */}
          {selectedMemberIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 bg-rose-50/90 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm mb-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-rose-600 text-white font-mono font-black text-xs flex items-center justify-center shadow-sm">
                  {selectedMemberIds.length}
                </span>
                <div>
                  <p className="text-xs font-black text-rose-950">
                    {selectedMemberIds.length} Members Selected ({selectedMemberIds.length} सभासद निवडले)
                  </p>
                  <p className="text-[10px] text-rose-600 font-semibold">
                    निवडलेले सर्व सभासद एका क्लिकवर सिस्टीममधून हटवता येतील.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setSelectedMemberIds([])}
                  className="px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-rose-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Deselect All (निवड रद्द)
                </button>
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteModalOpen(true)}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md shadow-rose-600/20 active:scale-95"
                >
                  <Trash2 size={13} />
                  <span>Delete Selected ({selectedMemberIds.length})</span>
                </button>
              </div>
            </motion.div>
          )}

          {viewMode === 'table' ? (
            /* High-Density Enterprise Data Table View */
            <div className="bg-white border border-slate-200/90 rounded-3xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={filteredMembers.length > 0 && selectedMemberIds.length === filteredMembers.length}
                          onChange={toggleSelectAll}
                          className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
                          title="Select All Members"
                        />
                      </th>
                      <th className="py-3.5 px-3">Member / Practitioner</th>
                      <th className="py-3.5 px-3">Member ID</th>
                      {!normalizedLockedDistrict && <th className="py-3.5 px-3">Territory / District</th>}
                      <th className="py-3.5 px-3">Lab / Organization</th>
                      <th className="py-3.5 px-3">Contact</th>
                      <th className="py-3.5 px-3">Type</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {paginatedMembers.map((reg) => {
                      const isApproved = reg.status === 'approved';
                      const isPending = reg.status === 'pending' || reg.status === 'verified';
                      const isAdminAdded = reg.memberType === 'district_admin';
                      const isOld = reg.memberType === 'old' || isAdminAdded;
                      const isSelected = selectedMemberIds.includes(reg.id);

                      return (
                        <tr
                          key={reg.id}
                          className={`transition-colors group ${isSelected ? 'bg-rose-50/40' : 'hover:bg-slate-50/80'}`}
                        >
                          {/* Row Selection Checkbox */}
                          <td className="py-3.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectMember(reg.id)}
                              className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
                            />
                          </td>

                          {/* Member / Practitioner */}
                          <td className="py-3 px-2.5">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                {reg.profilePhoto ? (
                                  <img src={reg.profilePhoto} alt={reg.fullName} className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-xs font-black text-primary-600">
                                    {reg.fullName?.charAt(0) || 'M'}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p
                                  onClick={() => !normalizedLockedDistrict && setViewingReg(reg)}
                                  className={`font-black text-slate-900 truncate max-w-[165px] ${
                                    !normalizedLockedDistrict ? 'group-hover:text-primary-600 cursor-pointer' : ''
                                  }`}
                                >
                                  {reg.fullName}
                                </p>
                                <p className="text-[10px] font-bold text-slate-400 truncate max-w-[165px]">
                                  {reg.qualification || 'Clinical Practitioner'}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Member ID */}
                          <td className="py-3 px-2.5">
                            {isBulkEditIds ? (
                              <input
                                type="text"
                                value={editedMemberIds[reg.id] ?? (reg.membershipId || reg.registrationNo || '')}
                                onChange={(e) =>
                                  setEditedMemberIds((prev) => ({ ...prev, [reg.id]: e.target.value }))
                                }
                                placeholder="Member ID"
                                className="w-36 bg-white border-2 border-amber-400 focus:border-primary-600 rounded-lg px-2 py-1 text-[11px] font-mono font-black text-slate-900 outline-none"
                              />
                            ) : (
                              <span className="font-mono font-black text-[11px] text-primary-700 bg-primary-50 border border-primary-200/80 px-2 py-1 rounded-lg inline-block">
                                {reg.membershipId || reg.registrationNo || 'UNASSIGNED'}
                              </span>
                            )}
                          </td>

                          {/* Territory / District (hidden when locked to single district) */}
                          {!normalizedLockedDistrict && (
                            <td className="py-3.5 px-3">
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black uppercase">
                                  <MapPin size={10} /> {reg.district || 'Unassigned'}
                                </span>
                                {(reg.taluka || reg.city) && (
                                  <p className="text-[10px] text-slate-400 font-semibold truncate max-w-[140px]">
                                    {[reg.taluka, reg.city].filter(Boolean).join(', ')}
                                  </p>
                                )}
                              </div>
                            </td>
                          )}

                          {/* Lab / Organization */}
                          <td className="py-3 px-2.5">
                            <div className="flex items-center gap-1.5 text-slate-700 max-w-[130px]">
                              <Building size={13} className="text-slate-400 shrink-0" />
                              <span className="font-bold truncate">{reg.organization || 'Diagnostic Lab'}</span>
                            </div>
                          </td>

                          {/* Contact */}
                          <td className="py-3 px-2.5">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1 text-slate-700 font-semibold">
                                <Phone size={11} className="text-slate-400" />
                                <span>{reg.phone || '—'}</span>
                                {reg.phone && (
                                  <a
                                    href={`https://wa.me/91${reg.phone.replace(/\D/g, '').slice(-10)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-emerald-600 hover:text-emerald-700 ml-0.5"
                                    title="Chat on WhatsApp"
                                  >
                                    <MessageCircle size={12} />
                                  </a>
                                )}
                              </div>
                              {reg.email && (
                                <p className="text-[10px] text-slate-400 truncate max-w-[130px]">
                                  {reg.email}
                                </p>
                              )}
                            </div>
                          </td>

                          {/* Membership Type */}
                          <td className="py-3.5 px-3">
                            {isAdminAdded ? (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-black uppercase tracking-wider whitespace-nowrap">
                                Admin Added
                              </span>
                            ) : isOld ? (
                              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-black uppercase tracking-wider">
                                Old Member
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 border border-cyan-200 text-[9px] font-black uppercase tracking-wider">
                                New Online
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-2.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border whitespace-nowrap ${isApproved
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : isPending
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${isApproved ? 'bg-emerald-500' : isPending ? 'bg-amber-500' : 'bg-rose-500'
                                }`} />
                              {reg.status}
                            </span>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-3 px-2.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              {!normalizedLockedDistrict && (
                                <button
                                  type="button"
                                  onClick={() => setViewingReg(reg)}
                                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-all"
                                  title="View Membership Form & Dossier"
                                >
                                  <FileText size={14} />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => openEditMember(reg)}
                                className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-all"
                                title="Edit Member (माहिती बदला)"
                              >
                                <Edit2 size={14} />
                              </button>

                              <button
                                type="button"
                                onClick={() => setMemberToDelete(reg)}
                                className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-all"
                                title="Delete Member (सभासद हटवा)"
                              >
                                <Trash2 size={14} />
                              </button>

                              {isPending && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleAction(reg.id, 'approved')}
                                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black uppercase transition-all"
                                    title="Approve"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAction(reg.id, 'rejected')}
                                    className="px-2 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-[10px] font-black uppercase transition-all"
                                    title="Reject"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-bold text-slate-500">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredMembers.length)} of {filteredMembers.length} (Total {totalMembersCount})
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-all"
                    >
                      Prev
                    </button>
                    <span className="text-slate-700 font-black">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-all"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Modern Compact Cards Grid */
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedMembers.map((reg) => {
                  const isApproved = reg.status === 'approved';
                  const isPending = reg.status === 'pending' || reg.status === 'verified';
                  const isAdminAdded = reg.memberType === 'district_admin';
                  const isOld = reg.memberType === 'old' || isAdminAdded;
                  const isSelected = selectedMemberIds.includes(reg.id);

                  return (
                    <motion.div
                      layout
                      key={reg.id}
                      className={`bg-white border rounded-2xl p-5 transition-all flex flex-col justify-between space-y-4 group ${isSelected ? 'border-rose-400 bg-rose-50/20 shadow-md' : 'border-slate-200/90 hover:border-primary-400 hover:shadow-md'
                        }`}
                    >
                      <div className="space-y-3">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectMember(reg.id)}
                              className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
                              title="Select for bulk action"
                            />
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                              <MapPin size={9} /> {reg.district || 'Unassigned'}
                            </span>
                            {isAdminAdded ? (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-black uppercase tracking-wider">
                                Admin Added
                              </span>
                            ) : isOld && (
                              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-black uppercase tracking-wider">
                                Old Member
                              </span>
                            )}
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${isApproved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isPending
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                          >
                            {reg.status}
                          </span>
                        </div>

                        {/* Profile & Name */}
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center shrink-0">
                            {reg.profilePhoto ? (
                              <img src={reg.profilePhoto} alt={reg.fullName} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-base font-black text-primary-600">
                                {reg.fullName?.charAt(0) || 'M'}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="text-[10px] font-mono font-black text-primary-600">
                              {reg.membershipId || reg.registrationNo || 'NO-ID'}
                            </p>
                            <h4
                              onClick={() => !normalizedLockedDistrict && setViewingReg(reg)}
                              className={`text-sm font-black text-slate-900 truncate ${
                                !normalizedLockedDistrict ? 'hover:text-primary-600 cursor-pointer' : ''
                              }`}
                            >
                              {reg.fullName}
                            </h4>
                            <p className="text-[11px] font-semibold text-slate-400 truncate">
                              {reg.qualification || 'Practitioner'}
                            </p>
                          </div>
                        </div>

                        {/* Lab & Info */}
                        <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs">
                          <div className="flex items-center gap-1.5 text-slate-700 truncate">
                            <Building size={12} className="text-slate-400 shrink-0" />
                            <span className="font-bold truncate">{reg.organization || 'Diagnostic Lab'}</span>
                          </div>

                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Phone size={12} className="text-slate-400 shrink-0" />
                            <span className="font-semibold">{reg.phone || '—'}</span>
                          </div>

                          {reg.email && (
                            <div className="flex items-center gap-1.5 text-slate-600 truncate">
                              <Mail size={12} className="text-slate-400 shrink-0" />
                              <span className="font-semibold truncate">{reg.email}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {!normalizedLockedDistrict && (
                            <button
                              type="button"
                              onClick={() => setViewingReg(reg)}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all"
                            >
                              <FileText size={13} />
                              <span>View Dossier</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setMemberToDelete(reg)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-all"
                            title="Delete Member (सभासद हटवा)"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {isPending && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleAction(reg.id, 'approved')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black uppercase transition-all"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAction(reg.id, 'rejected')}
                              className="px-2 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-xs font-black uppercase transition-all"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              {totalPages > 1 && (
                <div className="mt-5 px-5 py-3 bg-white border border-slate-200/80 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-slate-500">
                  <span>
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredMembers.length)} of {filteredMembers.length} Members
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition-all"
                    >
                      Prev
                    </button>
                    <span className="text-slate-800 font-black">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition-all"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: BULK EXCEL IMPORT (एक्सेल मधून सभासद आयात)             */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isImportModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              className="bg-white rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl my-8 border border-slate-200"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Bulk Import Members from Excel (एक्सेल आयात)
                    </h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                      Select target district, download template or upload existing member sheet (.xlsx, .xls, .csv)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsImportModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 sm:p-8 space-y-6 max-h-[78vh] overflow-y-auto custom-scrollbar">
                {importError && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2.5">
                    <AlertCircle size={18} className="shrink-0 text-rose-600" />
                    <span>{importError}</span>
                  </div>
                )}

                {importSuccess && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center gap-2.5">
                    <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
                    <span>{importSuccess}</span>
                  </div>
                )}

                {/* Step 1: Select District (CRITICAL USER REQUIREMENT!) */}
                <div className="p-5 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200 rounded-2xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                      <MapPin size={16} className="text-blue-600" />
                      1. Select Target District for Import (जिल्हा निवडा) *
                    </label>
                    <div className="flex items-center gap-2">
                      {!normalizedLockedDistrict && (
                        <button
                          type="button"
                          onClick={() => handleDistrictChangeForImport('auto')}
                          className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full border transition-all ${importDistrict === 'auto'
                            ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                            : 'bg-white text-primary-700 border-primary-300 hover:bg-primary-50'
                            }`}
                        >
                          Mix District (Auto)
                        </button>
                      )}
                      <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                        {normalizedLockedDistrict ? 'Locked to Your District' : 'Required'}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-slate-600">
                    {normalizedLockedDistrict
                      ? `सर्व आयात केलेले सभासद फक्त ${normalizedLockedDistrict} जिल्ह्यामध्ये नोंदवले जातील.`
                      : importDistrict === 'auto'
                        ? 'मिक्स जिल्हा मोड चालू आहे: प्रत्येक सभासद एक्सेलमधील त्याच्या स्वतःच्या जिल्ह्याखाली नोंदवला जाईल.'
                        : 'सर्व आयात केलेले सभासद या निवडलेल्या जिल्ह्यामध्ये नोंदवले जातील. मिक्स शीटसाठी "Mix District" निवडा.'}
                  </p>
                  <div className="pt-1">
                    <select
                      disabled={Boolean(normalizedLockedDistrict)}
                      value={normalizedLockedDistrict || importDistrict}
                      onChange={(e) => handleDistrictChangeForImport(e.target.value)}
                      className={`w-full border border-blue-300 rounded-xl px-4 py-3 text-xs font-black text-slate-900 focus:border-primary-600 outline-none shadow-sm ${normalizedLockedDistrict ? 'bg-slate-100 cursor-not-allowed' : 'bg-white cursor-pointer'
                        }`}
                    >
                      {!normalizedLockedDistrict && (
                        <option value="auto">Mix District (सर्व जिल्हे मिक्स — प्रत्येक सभासद त्याच्या जिल्ह्यात जाईल)</option>
                      )}
                      {normalizedLockedDistrict && !MAHARASHTRA_DISTRICTS.includes(normalizedLockedDistrict) && (
                        <option value={normalizedLockedDistrict}>{normalizedLockedDistrict} (महाराष्ट्र)</option>
                      )}
                      {MAHARASHTRA_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d} (महाराष्ट्र)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Standard Format Indicator */}
                <div className="p-3.5 bg-indigo-50/70 border border-indigo-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-indigo-900 font-bold">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 bg-indigo-600 text-white text-[10px] font-black rounded-lg uppercase tracking-wider shrink-0">
                      Standard ACLAP Format
                    </span>
                    <span className="text-[11px] text-indigo-800 font-semibold">
                      जिल्हा रजिस्टर फॉरमॅट (District Register Columns):
                    </span>
                  </div>
                  <span className="font-mono text-[10px] sm:text-[11px] text-indigo-950 font-bold bg-white/80 px-2.5 py-1 rounded-lg border border-indigo-200/60 break-all">
                    SR.NO. • NAME • MEMBERSHIP NO. • VALID UP TO • AGE • GRANDER • ADD • NUMBER • GMAIL • REMARK
                  </span>
                </div>

                {/* Step 2: Download Sample Template & File Upload */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Download Template Card */}
                  <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
                        <Download size={15} className="text-emerald-600" />
                        <span>2. Sample Template (नमुना फाईल)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium mt-1">
                        तुमच्या जिल्ह्यातील सभासदांची माहिती भरण्यासाठी <strong>{importDistrict.toUpperCase()}.xlsx</strong> ही तयार नमुना फाईल डाउनलोड करा.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadSampleTemplate}
                      className="w-full py-2.5 px-4 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
                    >
                      <FileSpreadsheet size={15} className="text-emerald-600" />
                      <span>Download {importDistrict.toUpperCase()}.xlsx Template</span>
                    </button>
                  </div>

                  {/* Upload File Card */}
                  <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
                        <Upload size={15} className="text-primary-600" />
                        <span>3. Upload Excel / CSV (फाईल निवडा)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium mt-1">
                        तयार असलेली <strong>.xlsx</strong>, <strong>.xls</strong> किंवा <strong>.csv</strong> फाईल निवडा (Sheet1 वरील सर्व ओळी आपोआप वाचल्या जातील).
                      </p>
                    </div>

                    <label className="w-full cursor-pointer py-2.5 px-4 bg-primary-50 hover:bg-primary-100 border border-dashed border-primary-300 rounded-xl text-xs font-black text-primary-700 flex items-center justify-center gap-2 transition-all active:scale-95">
                      <FileUp size={15} />
                      <span className="truncate">
                        {importFile ? importFile.name : 'Choose Excel File (.xlsx, .csv)'}
                      </span>
                      <input
                        type="file"
                        accept=".xlsx, .xls, .csv"
                        onChange={handleExcelFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Step 3: Live Preview Table (if file uploaded) */}
                {importPreviewAnalysis.rows.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <FileCheck size={16} className="text-emerald-600" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">
                          Data Preview ({importPreviewAnalysis.rows.length} Rows • {importDistrict})
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          New: {importPreviewAnalysis.newCount}
                        </span>
                        {importPreviewAnalysis.duplicateCount > 0 && (
                          <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                            Duplicate Entry: {importPreviewAnalysis.duplicateCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {importPreviewAnalysis.duplicateCount > 0 && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-[11px] font-bold flex items-center gap-2">
                        <AlertCircle size={15} className="shrink-0 text-rose-600" />
                        <span>
                          या शीटमध्ये <strong>{importPreviewAnalysis.duplicateCount} Duplicate Entry</strong> आढळल्या आहेत (नाव आधीच आहे). त्या खाली लाल रंगात दाखवल्या आहेत आणि अपलोड करताना आपोआप वगळल्या जातील.
                        </span>
                      </div>
                    )}

                    <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-64 overflow-y-auto custom-scrollbar">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100/90 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 sticky top-0 bg-slate-100 z-10">
                            <th className="py-2.5 px-3">SR.NO.</th>
                            <th className="py-2.5 px-3">NAME (सभासद नाव)</th>
                            <th className="py-2.5 px-3">MEMBERSHIP NO.</th>
                            <th className="py-2.5 px-3">DISTRICT</th>
                            <th className="py-2.5 px-3">NUMBER (मोबाईल)</th>
                            <th className="py-2.5 px-3">ADD (पत्ता)</th>
                            <th className="py-2.5 px-3">GMAIL</th>
                            <th className="py-2.5 px-3">GRANDER</th>
                            <th className="py-2.5 px-3">VALID UP TO</th>
                            <th className="py-2.5 px-3">REMARK</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {[
                            ...importPreviewAnalysis.rows.filter((r) => r.isDuplicate),
                            ...importPreviewAnalysis.rows.filter((r) => !r.isDuplicate).slice(0, 15),
                          ].map((row, idx) => (
                            <tr key={idx} className={row.isDuplicate ? 'bg-rose-50/70 hover:bg-rose-50' : 'hover:bg-slate-50'}>
                              <td className="py-2 px-3 text-slate-400 font-mono text-[10px]">{row._rowIndex}</td>
                              <td className="py-2 px-3 font-bold text-slate-900">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{row.fullName}</span>
                                  {row.isDuplicate && (
                                    <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-300 text-[9px] font-black uppercase tracking-wider whitespace-nowrap">
                                      {row.duplicateReason}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 font-mono font-black text-primary-700 text-[11px] whitespace-nowrap">
                                {row.membershipId || 'AUTO-ID'}
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[10px]">
                                  {row.district}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-600 font-mono whitespace-nowrap">
                                {row.phone || <span className="text-slate-300 italic">—</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-600 truncate max-w-[140px]">
                                {row.address || <span className="text-slate-300 italic">—</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-600 truncate max-w-[130px] font-mono text-[11px]">
                                {row.email || <span className="text-slate-300 italic">—</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-600 uppercase text-[10px] font-bold">
                                {row.gender || <span className="text-slate-300 italic">—</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-500 font-mono text-[10px] whitespace-nowrap">
                                {row.validUpto || <span className="text-slate-300 italic">—</span>}
                              </td>
                              <td className="py-2 px-3 text-slate-500 text-[10px] truncate max-w-[100px]">
                                {row.remark || <span className="text-slate-300 italic">—</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {importPreviewAnalysis.newCount > 15 && (
                      <p className="text-[10px] text-slate-400 font-bold text-center">
                        ...and {importPreviewAnalysis.newCount - 15} more new rows ready for batch insertion.
                      </p>
                    )}

                    {/* Progress Bar when importing */}
                    {importing && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between text-xs font-black text-slate-700">
                          <span className="flex items-center gap-2">
                            <Loader2 size={14} className="animate-spin text-primary-600" />
                            <span>Importing records into database...</span>
                          </span>
                          <span>
                            {importProgress.current} / {importProgress.total} (
                            {Math.round((importProgress.current / (importProgress.total || 1)) * 100)}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.round((importProgress.current / (importProgress.total || 1)) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Information Box */}
                <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl text-[11px] text-amber-800 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Sparkles size={13} className="text-amber-600 shrink-0" />
                    <span>महत्त्वाची टीप (Important Note):</span>
                  </p>
                  <p className="text-slate-600 font-medium">
                    आयात केलेले सर्व सभासद थेट <strong>Approved</strong> स्थितीत नोंदवले जातील. त्यामुळे इव्हेंट नोंदणीच्या वेळी (Event Registration) त्यांनी Member ID टाकल्यावर त्यांचे नाव, मोबाईल व लॅबची माहिती आपोआप शोधली जाईल.
                  </p>
                </div>

                {/* Footer Buttons */}
                <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(false)}
                    disabled={importing}
                    className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={importing || importPreviewAnalysis.newCount === 0}
                    onClick={handleExecuteImport}
                    className="px-7 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-600/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                  >
                    {importing ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    <span>
                      Import {importPreviewAnalysis.newCount > 0 ? `${importPreviewAnalysis.newCount} Members` : 'Excel'}{' '}
                      {importDistrict === 'auto' ? '(Mix Districts)' : `to ${importDistrict}`}
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD OLD MEMBER (जुना सभासद जोडा)                       */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              className="bg-white rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl my-8 border border-slate-200"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-md shadow-primary-600/20">
                    <UserPlus size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      {editingMemberId ? 'Edit Member Details (सभासद माहिती बदला)' : 'Add Old Member (जुना सभासद जोडा)'}
                    </h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                      {editingMemberId
                        ? 'Update existing member profile, territory & contact details'
                        : 'Register offline / historical association member into digital registry'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingMemberId(null);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleAddOldMember} className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
                {formError && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {formSuccess && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                    <span>{formSuccess}</span>
                  </div>
                )}

                {/* Section 1: ID & Classification */}
                <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <Award size={15} className="text-primary-600" />
                    1. Membership Identification (सदस्यता क्रमांक)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Member ID / Reg No * (e.g. LM-123 or WASH/25022/2603013)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. LM-123"
                        value={formData.membershipId}
                        onChange={(e) => setFormData({ ...formData, membershipId: e.target.value.toUpperCase() })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none uppercase font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Classification Type
                      </label>
                      <input
                        type="text"
                        disabled
                        value="Historical / Offline Registered Member (Old)"
                        className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Personal & Contact */}
                <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <UserCheck size={15} className="text-primary-600" />
                    2. Personal & Contact Details (वैयक्तिक माहिती)
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        First Name (नाव) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Rahul"
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Father / Middle Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Dnyaneshwar"
                        value={formData.fatherName}
                        onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Surname (आडनाव) *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Patil"
                        value={formData.surname}
                        onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Mobile Number (Optional • 10 Digits for WhatsApp)
                      </label>
                      <input
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        placeholder="e.g. rahul@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Territory & Lab */}
                <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                    <Building2 size={15} className="text-primary-600" />
                    3. Territory & Laboratory (जिल्हा व प्रयोगशाळा)
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        District (जिल्हा) *
                      </label>
                      <select
                        required
                        disabled={Boolean(normalizedLockedDistrict)}
                        value={normalizedLockedDistrict || formData.district}
                        onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                        className={`w-full border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none ${normalizedLockedDistrict ? 'bg-slate-100 cursor-not-allowed' : 'bg-white cursor-pointer'
                          }`}
                      >
                        {normalizedLockedDistrict && !MAHARASHTRA_DISTRICTS.includes(normalizedLockedDistrict) && (
                          <option value={normalizedLockedDistrict}>{normalizedLockedDistrict}</option>
                        )}
                        {MAHARASHTRA_DISTRICTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                        {!normalizedLockedDistrict && <option value="Other">Other / इतर</option>}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Taluka (तालुका)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Karvir"
                        value={formData.taluka}
                        onChange={(e) => setFormData({ ...formData, taluka: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        City / Village (गाव / शहर)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Kolhapur"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Lab Name (प्रयोगशाळेचे नाव)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Shree Diagnostic Pathology Lab"
                        value={formData.organization}
                        onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Qualification (शिक्षण)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. DMLT / B.Sc. DMLT"
                        value={formData.qualification}
                        onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Submit Action */}
                <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setEditingMemberId(null);
                    }}
                    className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMember}
                    className="px-7 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-primary-600/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                  >
                    {savingMember ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    <span>{editingMemberId ? 'Save Changes' : 'Save & Approve Old Member'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: BULK ADD MEMBERS WITH DISTRICT & MEMBER IDS            */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isBulkAddModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/60 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                    <Users size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">
                      Bulk Add Members (एकत्र सभासद जोडा)
                    </h2>
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Select District & Enter Multiple Members with Member IDs at Once
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBulkAddModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleBulkAddSave} className="p-6 space-y-5 overflow-y-auto flex-grow">
                {bulkAddError && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{bulkAddError}</span>
                  </div>
                )}
                {bulkAddSuccess && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-700 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>{bulkAddSuccess}</span>
                  </div>
                )}

                {/* District Selector & Quick Paste */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <MapPin size={14} className="text-blue-600" />
                      1. Select District (जिल्हा निवडा) *
                    </label>
                    <select
                      required
                      disabled={Boolean(normalizedLockedDistrict)}
                      value={normalizedLockedDistrict || bulkAddDistrict}
                      onChange={(e) => setBulkAddDistrict(e.target.value)}
                      className={`w-full border border-blue-300 rounded-xl px-3.5 py-2.5 text-xs font-black text-slate-900 outline-none ${normalizedLockedDistrict ? 'bg-slate-100 cursor-not-allowed' : 'bg-white cursor-pointer'
                        }`}
                    >
                      {normalizedLockedDistrict && !MAHARASHTRA_DISTRICTS.includes(normalizedLockedDistrict) && (
                        <option value={normalizedLockedDistrict}>{normalizedLockedDistrict}</option>
                      )}
                      {MAHARASHTRA_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] font-semibold text-slate-500">
                      खाली जोडलेले सर्व सभासद या जिल्ह्याखाली आपोआप Approved होतील.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                        Quick Paste (कॉलम निवडा व पेस्ट करा)
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={bulkPasteColumn}
                          onChange={(e) => setBulkPasteColumn(e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-[10px] font-black text-slate-800 outline-none cursor-pointer"
                          title="Select target column to paste into"
                        >
                          <option value="all">All Columns (ID, Name, Mobile...)</option>
                          <option value="membershipId">Only Member ID</option>
                          <option value="fullName">Only Full Name</option>
                          <option value="phone">Only Mobile</option>
                          <option value="organization">Only Lab / Org</option>
                          <option value="taluka">Only Taluka</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleParseBulkPaste}
                          disabled={!bulkPasteText.trim()}
                          className="px-3 py-1 bg-slate-900 hover:bg-black disabled:opacity-40 text-white rounded-lg text-[10px] font-black uppercase tracking-wider"
                        >
                          Load Rows
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={bulkPasteText}
                      onChange={(e) => setBulkPasteText(e.target.value)}
                      placeholder={
                        bulkPasteColumn === 'all'
                          ? 'प्रत्येक ओळीत: Member ID, Full Name, Mobile (ऐच्छिक)\nउदा. KOP/25001, Kiran Shivaji Patil, 9876543210'
                          : `निवडलेल्या कॉलममधील नावे/डेटा एकाखाली एक पेस्ट करा (प्रत्येक ओळीत एक)...`
                      }
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-[11px] font-medium text-slate-800 outline-none focus:border-primary-600"
                    />
                  </div>
                </div>

                {/* Multi-Row Input Table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="py-3 px-3 w-10 text-center">#</th>
                          <th className="py-3 px-2.5">Member ID *</th>
                          <th className="py-3 px-2.5">Full Name *</th>
                          <th className="py-3 px-2.5">Mobile (Optional)</th>
                          <th className="py-3 px-2.5">Lab / Org (Optional)</th>
                          <th className="py-3 px-2.5">Taluka (Optional)</th>
                          <th className="py-3 px-2 w-10 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bulkAddRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2 px-3 text-center font-mono font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                placeholder="e.g. KOP/25001"
                                value={row.membershipId}
                                onChange={(e) => {
                                  const next = [...bulkAddRows];
                                  next[idx] = { ...next[idx], membershipId: e.target.value };
                                  setBulkAddRows(next);
                                }}
                                className="w-full min-w-[130px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:border-primary-600 outline-none"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                placeholder="Full Name"
                                value={row.fullName}
                                onChange={(e) => {
                                  const next = [...bulkAddRows];
                                  next[idx] = { ...next[idx], fullName: e.target.value };
                                  setBulkAddRows(next);
                                }}
                                className="w-full min-w-[170px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-primary-600 outline-none"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="tel"
                                placeholder="Optional"
                                value={row.phone}
                                onChange={(e) => {
                                  const next = [...bulkAddRows];
                                  next[idx] = { ...next[idx], phone: e.target.value };
                                  setBulkAddRows(next);
                                }}
                                className="w-full min-w-[115px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-primary-600 outline-none"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                placeholder="Lab Name"
                                value={row.organization}
                                onChange={(e) => {
                                  const next = [...bulkAddRows];
                                  next[idx] = { ...next[idx], organization: e.target.value };
                                  setBulkAddRows(next);
                                }}
                                className="w-full min-w-[130px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-primary-600 outline-none"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                placeholder="Taluka"
                                value={row.taluka}
                                onChange={(e) => {
                                  const next = [...bulkAddRows];
                                  next[idx] = { ...next[idx], taluka: e.target.value };
                                  setBulkAddRows(next);
                                }}
                                className="w-full min-w-[100px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-primary-600 outline-none"
                              />
                            </td>
                            <td className="py-2 px-2 text-center">
                              {bulkAddRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setBulkAddRows(bulkAddRows.filter((_, i) => i !== idx))}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                  title="Remove Row"
                                >
                                  <X size={14} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Add Rows & Submit */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkAddRows((prev) => [...prev, createEmptyBulkRow()])}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black"
                    >
                      + Add 1 Row
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBulkAddRows((prev) => [...prev, ...Array.from({ length: 5 }, createEmptyBulkRow)])
                      }
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black"
                    >
                      + Add 5 Rows
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsBulkAddModalOpen(false)}
                      className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={bulkAddSaving}
                      className="px-7 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                    >
                      {bulkAddSaving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                      <span>
                        {bulkAddSaving
                          ? 'Saving...'
                          : `Save All (${bulkAddRows.filter((r) => r.membershipId.trim() && r.fullName.trim()).length})`}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: FULL MEMBERSHIP FORM / DOCUMENT VIEWER                 */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {viewingReg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-primary-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-primary-600/20">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                      Membership Document Dossier
                    </h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                      {viewingReg.district} District • {viewingReg.membershipId || viewingReg.registrationNo || 'New'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-black transition-all active:scale-95 shadow-md shadow-slate-900/10"
                  >
                    <Printer size={14} /> Download / Print A4
                  </button>
                  <button
                    onClick={() => setViewingReg(null)}
                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Modal Content - Scrollable Form */}
              <div className="flex-grow overflow-y-auto p-6 sm:p-10 bg-slate-100/70 custom-scrollbar flex justify-center">
                <div className="print-container w-full max-w-4xl bg-white shadow-lg rounded-2xl p-6 sm:p-8">
                  <MembershipFormPDF ref={printRef} data={viewingReg} />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-5 border-t border-slate-100 bg-white flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-400">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    Status: {viewingReg.status} • {viewingReg.district}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const m = viewingReg;
                      setViewingReg(null);
                      setMemberToDelete(m);
                    }}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95"
                    title="Delete Member (सभासद हटवा)"
                  >
                    <Trash2 size={13} />
                    <span>Delete Member (हटवा)</span>
                  </button>

                  {viewingReg.status !== 'approved' ? (
                    <>
                      <button
                        onClick={() => {
                          handleAction(viewingReg.id, 'rejected');
                          setViewingReg(null);
                        }}
                        className="text-xs font-black uppercase tracking-wider text-slate-500 hover:text-rose-600 transition-colors px-3 py-1.5"
                      >
                        Reject Application
                      </button>
                      <button
                        onClick={() => {
                          handleAction(viewingReg.id, 'approved');
                          setViewingReg(null);
                        }}
                        className="bg-emerald-600 text-white px-6 py-2 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-emerald-700 transition-all active:scale-95 shadow-lg shadow-emerald-600/10"
                      >
                        Approve & Grant ID
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setViewingReg(null)}
                      className="px-5 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                    >
                      Close Preview
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: SINGLE MEMBER DELETE CONFIRMATION                      */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {memberToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 p-6 space-y-5"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 shadow-sm">
                  <Trash2 size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Delete Member Record?
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold">
                    हा सभासद डेटाबेसमधून कायमचा हटवायचा आहे का?
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-400">Full Name</span>
                  <span className="font-black text-slate-900 text-right">{memberToDelete.fullName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-400">Member ID</span>
                  <span className="font-mono font-black text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md">
                    {memberToDelete.membershipId || memberToDelete.registrationNo || 'No ID'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-400">District</span>
                  <span className="font-bold text-slate-700">{memberToDelete.district || 'Unassigned'}</span>
                </div>
                {memberToDelete.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-slate-400">Mobile</span>
                    <span className="font-mono text-slate-700">{memberToDelete.phone}</span>
                  </div>
                )}
                {memberToDelete.organization && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-slate-400">Lab / Org</span>
                    <span className="text-slate-700 truncate max-w-[200px]">{memberToDelete.organization}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl flex items-start gap-2 text-[11px] text-rose-700">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>
                  <strong>सावधान:</strong> हा सभासद हटवल्यानंतर त्यांची नोंद कायमची नष्ट होईल व त्यांना इव्हेंट नोंदणीच्या वेळी सभासद म्हणून ओळखता येणार नाही.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setMemberToDelete(null)}
                  className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 transition-colors disabled:opacity-50"
                >
                  Cancel (रद्द करा)
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleDeleteMember(memberToDelete)}
                  className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                >
                  {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  <span>{deleting ? 'Deleting...' : 'Yes, Delete Member'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: BULK DELETE CONFIRMATION                               */}
      {/* ------------------------------------------------------------- */}
      <AnimatePresence>
        {isBulkDeleteModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 p-6 space-y-5"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 shadow-sm">
                  <Trash2 size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                    Delete {selectedMemberIds.length} Members?
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold">
                    निवडलेले सर्व सभासद डेटाबेसमधून कायमचे हटवायचे आहेत का?
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-400">Total Selected</span>
                  <span className="font-mono font-black text-rose-600 text-sm">
                    {selectedMemberIds.length} Records
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  तुम्ही निवडलेले <strong>{selectedMemberIds.length} सभासद</strong> डेटाबेसमधून कायमचे नष्ट होतील. ही क्रिया पुन्हा पूर्ववत करता येणार नाही.
                </p>
              </div>

              <div className="p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl flex items-start gap-2 text-[11px] text-rose-700">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>
                  <strong>चेतावणी:</strong> डिलीट केल्यानंतर हे सर्व मेंबर्स डेटाबेस व इव्हेंट व्हॅलिडेशन सिस्टीममधून काढून टाकले जातील.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setIsBulkDeleteModalOpen(false)}
                  className="px-5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-800 transition-colors disabled:opacity-50"
                >
                  Cancel (रद्द करा)
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleBulkDelete}
                  className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                >
                  {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  <span>{deleting ? 'Deleting...' : `Yes, Delete ${selectedMemberIds.length} Members`}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MembersSection;
